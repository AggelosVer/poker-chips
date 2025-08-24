-- Create custom types
CREATE TYPE public.ledger_entry_type AS ENUM (
    'BUY_IN',
    'REBUY',
    'ADD_TO_POT',
    'SETTLE',
    'ADJUST',
    'CASH_OUT'
);

-- Create tables
CREATE TABLE public.parties (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    code text NOT NULL UNIQUE,
    host_id uuid REFERENCES auth.users(id) NOT NULL,
    currency character varying(3) NOT NULL,
    buy_in integer NOT NULL,
    min_rebuy integer,
    max_players integer DEFAULT 10 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);
COMMENT ON TABLE public.parties IS 'Stores information about each poker party.';

CREATE TABLE public.party_members (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    party_id uuid REFERENCES public.parties(id) ON DELETE CASCADE NOT NULL,
    user_id uuid REFERENCES auth.users(id) NOT NULL,
    display_name character varying(50) NOT NULL,
    joined_at timestamp with time zone DEFAULT now() NOT NULL,
    UNIQUE(party_id, user_id)
);
COMMENT ON TABLE public.party_members IS 'Connects users to parties they have joined.';

CREATE TABLE public.ledger (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    party_id uuid REFERENCES public.parties(id) ON DELETE CASCADE NOT NULL,
    actor_id uuid REFERENCES auth.users(id),
    type public.ledger_entry_type NOT NULL,
    amount_cents integer NOT NULL,
    meta jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);
COMMENT ON TABLE public.ledger IS 'An immutable log of all financial transactions within a party.';

CREATE TABLE public.pots (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    party_id uuid REFERENCES public.parties(id) ON DELETE CASCADE NOT NULL,
    amount_cents integer DEFAULT 0 NOT NULL,
    hand_no integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);
COMMENT ON TABLE public.pots IS 'Represents the current state of the pot for a given hand.';

-- Enable Row Level Security
ALTER TABLE public.parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.party_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pots ENABLE ROW LEVEL SECURITY;

-- Helper function to check if a user is a member of a party
CREATE OR REPLACE FUNCTION public.is_party_member(p_party_id uuid, p_user_id uuid)
RETURNS boolean AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM public.party_members
        WHERE party_id = p_party_id AND user_id = p_user_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RLS Policies for parties
CREATE POLICY "Allow members to read party details"
ON public.parties FOR SELECT
USING (public.is_party_member(id, auth.uid()));

CREATE POLICY "Allow host to update party"
ON public.parties FOR UPDATE
USING (host_id = auth.uid())
WITH CHECK (host_id = auth.uid());

CREATE POLICY "Allow users to create parties"
ON public.parties FOR INSERT
WITH CHECK (true);

-- RLS Policies for party_members
CREATE POLICY "Allow members to see other members of their party"
ON public.party_members FOR SELECT
USING (public.is_party_member(party_id, auth.uid()));

CREATE POLICY "Allow users to join a party"
ON public.party_members FOR INSERT
WITH CHECK (true); -- Further checks might be needed, e.g., party not full

CREATE POLICY "Allow members to leave a party"
ON public.party_members FOR DELETE
USING (user_id = auth.uid());

-- RLS Policies for ledger
CREATE POLICY "Allow members to read ledger of their party"
ON public.ledger FOR SELECT
USING (public.is_party_member(party_id, auth.uid()));

CREATE POLICY "Allow members to insert into ledger"
ON public.ledger FOR INSERT
WITH CHECK (public.is_party_member(party_id, auth.uid()));

-- RLS Policies for pots
CREATE POLICY "Allow members to read pots of their party"
ON public.pots FOR SELECT
USING (public.is_party_member(party_id, auth.uid()));

CREATE POLICY "Allow members to update pots of their party"
ON public.pots FOR UPDATE
USING (public.is_party_member(party_id, auth.uid()))
WITH CHECK (public.is_party_member(party_id, auth.uid()));
