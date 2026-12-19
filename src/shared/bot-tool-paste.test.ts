import { describe, expect, it } from 'vitest'
import { parseBotToolPaste } from './bot-tool-paste'

describe('bot tool paste data', () => {
  it('extracts leading assignments and preserves exact argv, including empty and spaced values', () => {
    expect(
      parseBotToolPaste('TOKEN="a b" npx -y server "two words" "" " edge "', 'darwin')
    ).toMatchObject({
      command: 'npx',
      args: ['-y', 'server', 'two words', '', ' edge '],
      env: { TOKEN: 'a b' }
    })
  })
  it('preserves Windows executable paths on the execution target', () => {
    expect(
      parseBotToolPaste('"C:\\Program Files\\node.exe" "C:\\tools\\mcp.js" "two words"', 'win32')
    ).toMatchObject({
      command: 'C:\\Program Files\\node.exe',
      args: ['C:\\tools\\mcp.js', 'two words']
    })
  })
  it('uses execution-host environment key rules for pasted assignments too', () => {
    const source = 'TOKEN=one token=two node server.js'
    expect(() => parseBotToolPaste(source, 'win32')).toThrow('unique')
    expect(parseBotToolPaste(source, 'linux')).toMatchObject({
      env: { TOKEN: 'one', token: 'two' }
    })
  })
  it.each([
    'node ~/tools/weather/index.js',
    'npx -y acme-mcp --root ~/notes',
    'NOTES_DIR=~/notes npx -y acme-mcp',
    'NOTES_DIR=~ npx -y acme-mcp'
  ])('refuses an unquoted ~ that no shell will expand: %s', (value) => {
    expect(() => parseBotToolPaste(value, 'darwin')).toThrow('full path')
  })
  it('keeps a quoted ~ literal and a ~ in the command or mid-argument', () => {
    expect(
      parseBotToolPaste("~/bin/server '~/literal' --root=a~b NAME='~/x'x", 'linux')
    ).toMatchObject({
      command: '~/bin/server',
      args: ['~/literal', '--root=a~b', 'NAME=~/xx']
    })
    expect(parseBotToolPaste("NOTES_DIR='~/notes' npx server", 'linux')).toMatchObject({
      env: { NOTES_DIR: '~/notes' }
    })
  })
  it.each([
    'npx "unclosed',
    'npx server && echo bad',
    'npx $(whoami)',
    'npx server\nnext',
    'TOKEN=x',
    'ftp://example.com/mcp',
    'https://u:pw@example.com/mcp',
    'https:/broken',
    '{"mcpServers":{}}'
  ])('refuses malformed or shell paste without echoing it: %s', (value) => {
    expect(() => parseBotToolPaste(value, 'linux')).toThrow()
  })
})
