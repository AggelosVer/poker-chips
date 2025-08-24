CREATE OR REPLACE FUNCTION add_to_pot(p_party_id uuid, p_user_id uuid, p_amount_cents integer)
RETURNS void AS $$
BEGIN
  -- Add a negative ledger entry for the user
  INSERT INTO public.ledger (party_id, actor_id, type, amount_cents)
  VALUES (p_party_id, p_user_id, 'ADD_TO_POT', -p_amount_cents);

  -- Update the pot amount
  UPDATE public.pots
  SET amount_cents = amount_cents + p_amount_cents
  WHERE party_id = p_party_id;
END;
$$ LANGUAGE plpgsql; 
