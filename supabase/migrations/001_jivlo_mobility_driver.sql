-- JIVLO MOBILITY: Driver & Customer Role Separation, Atomic Order Lock & RLS
-- Extends existing auth.users without duplicating core user tables.

CREATE TYPE public.mobility_role AS ENUM ('customer', 'driver', 'customer_driver');
CREATE TYPE public.driver_verification_status AS ENUM ('unregistered', 'pending', 'approved', 'rejected');
CREATE TYPE public.mobility_order_status AS ENUM (
  'searching',
  'accepted',
  'arrived_pickup',
  'picked_up',
  'in_transit',
  'completed',
  'cancelled'
);

-- 1. Mobility Role Table (DB-enforced role validation, never trust UI buttons alone)
CREATE TABLE IF NOT EXISTS public.mobility_user_roles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.mobility_role NOT NULL DEFAULT 'customer',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Driver Public Operational Profile (Safe fields visible to assigned Customer only)
CREATE TABLE IF NOT EXISTS public.driver_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  city TEXT NOT NULL,
  verification_status public.driver_verification_status NOT NULL DEFAULT 'pending',
  rejection_reason TEXT,
  is_online BOOLEAN NOT NULL DEFAULT false,
  rating NUMERIC(3,2) NOT NULL DEFAULT 5.00,
  total_trips INTEGER NOT NULL DEFAULT 0,
  current_lat DOUBLE PRECISION,
  current_lng DOUBLE PRECISION,
  location_updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Protected Driver Private Identity & Documents (Strictly isolated from Customers)
CREATE TABLE IF NOT EXISTS public.driver_private_documents (
  driver_id UUID PRIMARY KEY REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  ktp_number TEXT NOT NULL,
  sim_number TEXT NOT NULL,
  ktp_photo_path TEXT,
  sim_photo_path TEXT,
  stnk_photo_path TEXT,
  skck_photo_path TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Driver Vehicles
CREATE TABLE IF NOT EXISTS public.driver_vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
  vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('motor', 'mobil')),
  vehicle_model TEXT NOT NULL,
  plate_number TEXT NOT NULL,
  vehicle_photo_path TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Unified Customer <-> Driver Mobility Orders
CREATE TABLE IF NOT EXISTS public.mobility_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  driver_id UUID REFERENCES public.driver_profiles(id) ON DELETE SET NULL,
  service_type TEXT NOT NULL,
  vehicle_required TEXT NOT NULL CHECK (vehicle_required IN ('motor', 'mobil')),
  mode TEXT NOT NULL CHECK (mode IN ('DEMO', 'LIVE')) DEFAULT 'LIVE',
  pickup_label TEXT NOT NULL,
  pickup_lat DOUBLE PRECISION NOT NULL,
  pickup_lng DOUBLE PRECISION NOT NULL,
  destination_label TEXT NOT NULL,
  destination_lat DOUBLE PRECISION NOT NULL,
  destination_lng DOUBLE PRECISION NOT NULL,
  distance_km NUMERIC(6,2) NOT NULL,
  gross_fare INTEGER NOT NULL,
  platform_fee INTEGER NOT NULL,
  driver_net_income INTEGER NOT NULL,
  status public.mobility_order_status NOT NULL DEFAULT 'searching',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);

-- 6. Order Chat Messages
CREATE TABLE IF NOT EXISTS public.mobility_order_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.mobility_orders(id) ON DELETE CASCADE,
  sender_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Driver Earnings & Payout Ledger
CREATE TABLE IF NOT EXISTS public.driver_earnings_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.mobility_orders(id) ON DELETE SET NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('trip_income', 'payout_request')),
  gross_amount INTEGER NOT NULL,
  fee_amount INTEGER NOT NULL DEFAULT 0,
  net_amount INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- ATOMIC ORDER ACCEPTANCE RPC (Prevents double-acceptance race condition)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.accept_mobility_order(p_order_id UUID)
RETURNS public.mobility_orders
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_driver public.driver_profiles;
  v_order public.mobility_orders;
BEGIN
  SELECT * INTO v_driver
  FROM public.driver_profiles
  WHERE user_id = auth.uid();

  IF NOT FOUND OR v_driver.verification_status <> 'approved' OR v_driver.is_online <> true THEN
    RAISE EXCEPTION 'Driver must be approved and ONLINE to accept orders';
  END IF;

  -- Row-level lock ensures strictly ONE driver can ever claim this searching order
  SELECT * INTO v_order
  FROM public.mobility_orders
  WHERE id = p_order_id
    AND status = 'searching'
    AND driver_id IS NULL
  FOR UPDATE SKIP LOCKED;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order already claimed or unavailable';
  END IF;

  UPDATE public.mobility_orders
  SET driver_id = v_driver.id,
      status = 'accepted',
      accepted_at = now()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.mobility_user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_private_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mobility_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mobility_order_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_earnings_ledger ENABLE ROW LEVEL SECURITY;

-- Roles: user can read own role only
CREATE POLICY "roles_select_own" ON public.mobility_user_roles
  FOR SELECT USING (user_id = auth.uid());

-- Driver profile: driver owns theirs; customer can ONLY view the driver assigned to their active order
CREATE POLICY "driver_profile_owner_or_active_customer" ON public.driver_profiles
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.mobility_orders o
      WHERE o.driver_id = driver_profiles.id
        AND o.customer_id = auth.uid()
        AND o.status IN ('accepted', 'arrived_pickup', 'picked_up', 'in_transit', 'completed')
    )
  );

-- Private documents (KTP, SIM, STNK, SKCK, Phone): STRICTLY owner driver only (never customers)
CREATE POLICY "driver_private_docs_owner_only" ON public.driver_private_documents
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.driver_profiles dp
      WHERE dp.id = driver_private_documents.driver_id
        AND dp.user_id = auth.uid()
    )
  );

-- Vehicles: owner driver or customer of active order
CREATE POLICY "driver_vehicles_owner_or_active_customer" ON public.driver_vehicles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.driver_profiles dp
      WHERE dp.id = driver_vehicles.driver_id AND dp.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.mobility_orders o
      WHERE o.driver_id = driver_vehicles.driver_id
        AND o.customer_id = auth.uid()
        AND o.status IN ('accepted', 'arrived_pickup', 'picked_up', 'in_transit')
    )
  );

-- Orders: Customer sees own orders; Approved ONLINE Driver sees searching orders or their own assigned orders
CREATE POLICY "orders_customer_or_eligible_driver" ON public.mobility_orders
  FOR SELECT USING (
    customer_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.driver_profiles dp
      WHERE dp.user_id = auth.uid()
        AND (
          dp.id = mobility_orders.driver_id
          OR (mobility_orders.status = 'searching' AND dp.verification_status = 'approved' AND dp.is_online = true)
        )
    )
  );

-- Messages: only customer or assigned driver of the order
CREATE POLICY "order_messages_participants_only" ON public.mobility_order_messages
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.mobility_orders o
      LEFT JOIN public.driver_profiles dp ON dp.id = o.driver_id
      WHERE o.id = mobility_order_messages.order_id
        AND (o.customer_id = auth.uid() OR dp.user_id = auth.uid())
    )
  );

-- Earnings: strictly owning driver
CREATE POLICY "driver_earnings_owner_only" ON public.driver_earnings_ledger
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.driver_profiles dp
      WHERE dp.id = driver_earnings_ledger.driver_id
        AND dp.user_id = auth.uid()
    )
  );
