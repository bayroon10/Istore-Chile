<?php

return [
    'function_calling_enabled' => env('SANTI_FUNCTION_CALLING_ENABLED', true),
    'max_questions_per_day' => (int) env('SANTI_MAX_QUESTIONS_PER_DAY', 1000),
    'max_tool_rounds' => (int) env('SANTI_MAX_TOOL_ROUNDS', 3),
    'max_tool_calls' => (int) env('SANTI_MAX_TOOL_CALLS', 6),
    'draft_ttl_hours' => (int) env('SANTI_DRAFT_TTL_HOURS', 48),
    'draft_max_per_hour' => (int) env('SANTI_DRAFT_MAX_PER_HOUR', 10),
    'draft_max_subtotal_clp' => (int) env('SANTI_DRAFT_MAX_SUBTOTAL_CLP', 5000000),
];
