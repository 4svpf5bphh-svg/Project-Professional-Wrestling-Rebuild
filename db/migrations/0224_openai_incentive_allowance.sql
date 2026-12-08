CREATE TABLE IF NOT EXISTS ppw_openai_incentive_daily_usage (
 usage_day date NOT NULL,
 model_group text NOT NULL CHECK (model_group IN ('SOL_ASTRA','TERRA_LUNA')),
 total_tokens bigint NOT NULL CHECK (total_tokens >= 0),
 PRIMARY KEY (usage_day,model_group)
);
