import {
  botToolNameFrom,
  BotToolServerSchema,
  botToolInputError,
  type BotToolServer
} from './bot-tools'
import { extractLeadingEnvAssignments } from './shell/launch/command-environment'
import { tokenizeCustomCommandTemplate } from './source-control/ai/generation/commit-message-prompt'

export function parseBotToolPaste(source: string, platform: NodeJS.Platform): BotToolServer {
  const text = source.trim()
  const name = botToolNameFrom(text)
  if (/^[{[]/.test(text)) {
    throw new Error(
      'Paste a server URL or start command, or enter the configuration in Edit details.'
    )
  }
  if (/^https?:|^[a-z][a-z0-9+.-]*:\/\//i.test(text)) {
    const result = BotToolServerSchema.safeParse({ name, url: text })
    if (!result.success) {
      throw new Error('Use an HTTP or HTTPS URL without embedded credentials.')
    }
    return result.data
  }
  const parsed = tokenizeCustomCommandTemplate(text, platform === 'win32' ? 'literal' : 'escape')
  if (!parsed.ok || parsed.spans.some((span) => span.divergesFromShell) || /[\r\n]/.test(text)) {
    throw new Error(
      'Use a single start command with balanced quotes, or enter the details manually. Shell expressions are not supported.'
    )
  }
  const {
    env,
    rest: [command, ...args]
  } = extractLeadingEnvAssignments(parsed.tokens)
  const commandIndex = parsed.tokens.length - args.length - 1
  // Servers start without a shell; only the launcher expands a leading ~ in the command itself.
  const unexpandedHome = parsed.spans.some((span, index) => {
    const raw = text.slice(span.start, span.end)
    return index < commandIndex
      ? raw[raw.indexOf('=') + 1] === '~'
      : index > commandIndex && raw.startsWith('~')
  })
  if (unexpandedHome) {
    throw new Error(
      'Write the full path instead of ~ in arguments and environment values. Orca starts the server without a shell, so ~ is not expanded there.'
    )
  }
  const input = {
    name: botToolNameFrom([command, ...args].join(' ')),
    command: command ?? '',
    args,
    env: Object.entries(env ?? {}).map(([key, value]) => ({ key, value }))
  }
  const error = botToolInputError(input, platform)
  if (error) {
    throw new Error(error)
  }
  return { name: input.name, command: input.command, args, ...(env ? { env } : {}) }
}
