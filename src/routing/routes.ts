import { marked } from 'marked'

import {
  agentController,
  examplesController,
  healthController,
  homeController,
  licenseController,
  skillsController,
  staticController,
} from '../controllers/index.js'

import { Router } from './router.js'

// Configure marked
marked.setOptions({
  breaks: true,
  gfm: true,
})

/**
 * Application routes configuration
 * Defines the mapping between URLs and controllers
 */
const router = new Router()

// 0. Health check (does not go through the site layout, so it still answers when the content is broken)
router.add('/health', healthController)

// 1. Static files (CSS, JS, Images)
// Regex: starts with /css/, /js/ or /images/
router.add(/^\/(css|js|images)\/.*$/, staticController)

// 2. LICENSE file
router.add('/LICENSE', licenseController)

// 3. Agents
// Regex: /agents, /agents/<slug>
router.add(/^\/agents(\/.*)?$/, agentController)

// 4. Skills
// Regex: /skills, /skills/<category>, /skills/<category>/<slug>
router.add(/^\/skills(\/.*)?$/, skillsController)

// 5. Examples
// Regex: /examples, /examples/<slug>, /examples/<slug>/references/<name>
router.add(/^\/examples(\/.*)?$/, examplesController)

// 6. Home (exact match)
router.add('/', homeController)
router.add('/index.html', homeController)

export default router
