import ejs from 'ejs'
import { readFileSync, statSync } from 'fs'
import { ServerResponse } from 'http'
import { join } from 'path'

import { type AgentSummary, listAgents } from './content/agents.js'
import { type ExampleSummary, listExamples } from './content/examples.js'
import type { Heading } from './content/markdown.js'
import type { Hero, RelatedItem } from './content/pages.js'
import { rootDir } from './content/paths.js'
import { type CategorySummary, listCategories } from './content/skills.js'

export interface NavData {
  agents: AgentSummary[]
  categories: CategorySummary[]
  examples: ExampleSummary[]
}

export type ActiveSection =
  | { type: 'overview' }
  | { type: 'agents' }
  | { type: 'agent'; slug: string }
  | { type: 'skills' }
  | { type: 'category'; slug: string }
  | { type: 'skill'; category: string; slug: string }
  | { type: 'examples' }
  | { type: 'example'; slug: string; reference?: string }

export interface RenderPageOptions {
  statusCode: number
  bodyHtml: string
  active: ActiveSection
  hero?: Hero
  toc?: Heading[]
  related?: RelatedItem[]
}

const templatePath = join(rootDir, 'views', 'index.ejs')
let cachedTemplate: { mtimeMs: number; render: ejs.TemplateFunction } | undefined

/** Compiles the layout once, and again only when the template file changes on disk. */
const loadTemplate = (): ejs.TemplateFunction => {
  const { mtimeMs } = statSync(templatePath)
  if (!cachedTemplate || cachedTemplate.mtimeMs !== mtimeMs) {
    cachedTemplate = { mtimeMs, render: ejs.compile(readFileSync(templatePath, 'utf-8'), { filename: templatePath }) }
  }
  return cachedTemplate.render
}

/**
 * Renders a page inside the shared site layout (sidebar navigation, optional
 * hero, content, table of contents and related items), and writes it to the
 * response. Every controller that produces HTML goes through this so the
 * layout is built consistently in one place.
 */
export const renderPage = (res: ServerResponse, options: RenderPageOptions): void => {
  const nav: NavData = { agents: listAgents(), categories: listCategories(), examples: listExamples() }
  const html = loadTemplate()({
    content: options.bodyHtml,
    nav,
    active: options.active,
    hero: options.hero ?? null,
    toc: options.toc ?? [],
    related: options.related ?? [],
  })

  res.setHeader('Content-Type', 'text/html;charset=utf-8')
  res.writeHead(options.statusCode)
  res.end(html)
}
