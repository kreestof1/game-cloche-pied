import { app } from '@azure/functions';
import { handleStep } from '../handler.js';

app.http('step', { methods: ['POST'], authLevel: 'anonymous', route: 'step', handler: handleStep });
