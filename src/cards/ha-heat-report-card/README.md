# HA Heat Report Card

Monthly heating reports kept as items in a to-do list (text, then `#DATA#` and JSON figures).

```yaml
type: custom:ha-heat-report-card
todo: todo.heat_reports
button: input_button.heat_report_now   # optional, "new report"
ai_platform: anthropic                 # integration that must have an AI task; "" to skip the check
```
