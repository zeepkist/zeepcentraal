UPDATE streamkist.streams SET activation_pending=true,policy_watch_id=$2 WHERE id=$1 RETURNING {{message_columns}}
