ALTER TABLE public.record_statistic
    ADD COLUMN percent_input_keyboard decimal(5,4) CHECK (percent_input_keyboard BETWEEN 0 AND 1),
    ADD COLUMN percent_input_controller decimal(5,4) CHECK (percent_input_controller BETWEEN 0 AND 1),
    ADD COLUMN percent_input_wheel decimal(5,4) CHECK (percent_input_wheel BETWEEN 0 AND 1),
    ADD COLUMN percent_input_other decimal(5,4) CHECK (percent_input_other BETWEEN 0 AND 1),
    ADD COLUMN afk boolean;
