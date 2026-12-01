import { checkAgents } from './coherence-agents.js'
import { checkSkills } from './coherence-skills.js'

export interface CoherenceReport {
  problems: string[]
  personas: number
  skills: number
}

export function checkContentCoherence(root: string): CoherenceReport {
  const agents = checkAgents(root)
  const skills = checkSkills(root)
  return {
    problems: [...agents.problems, ...skills.problems],
    personas: agents.personas,
    skills: skills.skills,
  }
}
