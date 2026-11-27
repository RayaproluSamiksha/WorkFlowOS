# Workflow engine boundary

Workflow generation and approval are implemented in backend/src/services/generatedWorkflowStore.ts and workflow routes. Execution coordination uses automationExecutor.ts and executionStore.ts. This directory documents the boundary; it is not a separate runtime package.
