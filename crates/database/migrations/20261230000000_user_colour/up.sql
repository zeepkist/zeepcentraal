ALTER TABLE public."user"
    ADD COLUMN colour text NOT NULL DEFAULT 'ffffffff'
    CONSTRAINT "CK_user_colour" CHECK (colour ~ '^[0-9a-f]{8}$');
