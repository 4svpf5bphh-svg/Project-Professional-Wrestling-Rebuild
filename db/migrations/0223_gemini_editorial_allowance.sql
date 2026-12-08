-- Shared, bounded Gemini editorial allowance, one row per UTC month.
CREATE TABLE IF NOT EXISTS ppw_gemini_monthly_usage (
 usage_month date PRIMARY KEY,
 call_count integer NOT NULL DEFAULT 0 CHECK(call_count>=0),
 reserved_microusd bigint NOT NULL DEFAULT 0 CHECK(reserved_microusd>=0),
 spent_microusd bigint NOT NULL DEFAULT 0 CHECK(spent_microusd>=0),
 reported_input_tokens bigint NOT NULL DEFAULT 0 CHECK(reported_input_tokens>=0),
 reported_output_tokens bigint NOT NULL DEFAULT 0 CHECK(reported_output_tokens>=0),
 completed_calls integer NOT NULL DEFAULT 0 CHECK(completed_calls>=0),
 failed_calls integer NOT NULL DEFAULT 0 CHECK(failed_calls>=0),
 uncertain_calls integer NOT NULL DEFAULT 0 CHECK(uncertain_calls>=0)
);
