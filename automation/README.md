# Automation boundary

The controlled local executor is backend/src/services/automationExecutor.ts. It simulates approved steps, stops for the optional CRM failure, and stores progress/history. No real Gmail, CRM or Slack automation is implemented. This directory is not a separate runtime package.
