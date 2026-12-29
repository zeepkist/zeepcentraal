ALTER TABLE public.record_statistic
    ADD COLUMN device_type integer CHECK (device_type BETWEEN 0 AND 15),
    ADD COLUMN percent_first_person decimal(5,4) CHECK (percent_first_person BETWEEN 0 AND 1);
