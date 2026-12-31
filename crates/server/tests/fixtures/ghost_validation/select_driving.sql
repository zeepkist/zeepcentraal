SELECT id_record, device_type, percent_first_person::text, afk,
       percent_input_keyboard::text, percent_input_controller::text,
       percent_input_wheel::text, percent_input_other::text
FROM public.record_statistic WHERE ghost_version = 9;
