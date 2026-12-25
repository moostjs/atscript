import type { TAtscriptConfigOutput } from '@atscript/core'
import { build } from '@atscript/core'
import { Cli, CliOption, CliExample } from '@moostjs/event-cli'
import type { TConsoleBase } from 'moost'
import { Controller, Description, InjectMoostLogger, Optional } from 'moost'

import { withLoadCheck } from '../codegen/js-next'
import { getConfig } from './config'
import { collectDiagnostics } from './diagnostics'
import { NOTHING_EMITTED_MESSAGE, emitDecision } from './emit-policy'
import { parseFormats } from './formats'

@Controller()
export class Commands {
  constructor(@InjectMoostLogger('asc') private readonly logger: TConsoleBase) {}

  @Cli('')
  @Description('Builds .as files using --config and --format')
  @CliExample('-c atscript.config.js', 'Build .as files using atscript.config.js')
  @CliExample('-f dts', 'Build "d.ts" files for ".as" files')
  @CliExample('-f dts,js', 'Build both "d.ts" and "js" files')
  @CliExample('--noEmit', 'Only check for errors, do not emit files')
  @CliExample('--skipDiag', 'Emit files without running diagnostics')
  async default(
    @CliOption('c', 'config')
    @Optional()
    @Description('Path to config file')
    configFile?: string,

    @CliOption('f', 'format')
    @Optional()
    @Description(
      'Output format (e.g. js, dts), or several separated by commas. Omit to run all plugins with their default output.'
    )
    format?: string,

    @CliOption('noEmit')
    @Optional()
    @Description('Only run diagnostics without emitting files')
    noEmit?: boolean,

    @CliOption('skipDiag')
    @Optional()
    @Description('Skip diagnostics and always emit files')
    skipDiag?: boolean
  ) {
    const config = await getConfig(configFile, this.logger)
    const formats = parseFormats(format ?? config.format)
    config.format = formats[0]
    this.logger.log(`Format: ${__DYE_CYAN__}${formats.join(', ')}${__DYE_COLOR_OFF__}`)
    const builder = await build(config)

    let errorCount = 0
    let warningCount = 0

    if (!skipDiag) {
      const diagnostics = await collectDiagnostics(builder)
      for (const message of diagnostics.messages) {
        this.logger.log(message)
      }
      errorCount = diagnostics.errors
      warningCount = diagnostics.warnings
    }

    let failedCount = 0
    const notWritten = (_: unknown, error: Error) => {
      failedCount++
      this.logger.log(`${__DYE_YELLOW__}not written: ${error.message}${__DYE_COLOR_OFF__}`)
    }
    const decision = emitDecision({ noEmit, skipDiag, errorCount })
    if (decision === 'emit') {
      // (a real build: its generated modules' loads are checked — one state per process, whichever
      // copy of the plugin the config loads)
      for (const each of formats) {
        const output = { ...config, format: each } as TAtscriptConfigOutput
        const out = await (skipDiag
          ? builder.write(output, undefined, notWritten)
          : withLoadCheck(() => builder.write(output)))
        for (const { target } of out) {
          this.logger.log(`✅ created ${__DYE_GREEN__}${target}${__DYE_COLOR_OFF__}`)
        }
        if (out.length === 0) {
          this.logger.warn(
            `Nothing written for format "${each}": the project needs .as files and a plugin that renders this format.`
          )
        }
      }
    }

    if (errorCount > 0 || warningCount > 0) {
      const parts = [] as string[]
      if (errorCount > 0) {
        parts.push(
          `${__DYE_RED__}${errorCount} error${errorCount > 1 ? 's' : ''}${__DYE_COLOR_OFF__}`
        )
      }
      if (warningCount > 0) {
        parts.push(
          `${__DYE_YELLOW__}${warningCount} warning${warningCount > 1 ? 's' : ''}${__DYE_COLOR_OFF__}`
        )
      }
      this.logger.log(`\nFound ${parts.join(' and ')}`)
    }

    if (decision === 'blocked') {
      this.logger.log(`${__DYE_YELLOW__}${NOTHING_EMITTED_MESSAGE}${__DYE_COLOR_OFF__}`)
    }
    if (failedCount > 0) {
      this.logger.log(
        `${__DYE_YELLOW__}${failedCount} file${failedCount > 1 ? 's' : ''} not written; an older output may still be there${__DYE_COLOR_OFF__}`
      )
    }
    if (errorCount > 0 || failedCount > 0) {
      process.exit(1)
    }
  }
}
