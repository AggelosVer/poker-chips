CREATE TABLE public.user_devices (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) NOT NULL,
    expo_push_token text NOT NULL UNIQUE,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow user to insert their own device token"
ON public.user_devices FOR INSERT
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Allow user to delete their own device token"
ON public.user_devices FOR DELETE
USING (user_id = auth.uid());
