/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { type SlashCommand, type ArgsSpec } from '../ui/commands/types.js';

export type ParsedSlashCommand = {
  commandToExecute: SlashCommand | undefined;
  args: string;
  canonicalPath: string[];
};

/**
 * Parses a raw slash command string into its command, arguments, and canonical path.
 * If no valid command is found, the `commandToExecute` property will be `undefined`.
 *
 * @param query The raw input string, e.g., "/memory add some data" or "/help".
 * @param commands The list of available top-level slash commands.
 * @returns An object containing the resolved command, its arguments, and its canonical path.
 */
export const parseSlashCommand = (
  query: string,
  commands: readonly SlashCommand[],
): ParsedSlashCommand => {
  const trimmed = query.trim();

  const parts = trimmed.substring(1).trim().split(/\s+/);
  const commandPath = parts.filter((p) => p); // The parts of the command, e.g., ['memory', 'add']

  let currentCommands = commands;
  let commandToExecute: SlashCommand | undefined;
  let pathIndex = 0;
  const canonicalPath: string[] = [];

  for (const part of commandPath) {
    // TODO: For better performance and architectural clarity, this two-pass
    // search could be replaced. A more optimal approach would be to
    // pre-compute a single lookup map in `CommandService.ts` that resolves
    // all name and alias conflicts during the initial loading phase. The
    // processor would then perform a single, fast lookup on that map.

    // First pass: check for an exact match on the primary command name.
    let foundCommand = currentCommands.find((cmd) => cmd.name === part);

    // Second pass: if no primary name matches, check for an alias.
    if (!foundCommand) {
      foundCommand = currentCommands.find((cmd) =>
        cmd.altNames?.includes(part),
      );
    }

    if (foundCommand) {
      commandToExecute = foundCommand;
      canonicalPath.push(foundCommand.name);
      pathIndex++;
      if (foundCommand.subCommands) {
        currentCommands = foundCommand.subCommands;
      } else {
        break;
      }
    } else {
      break;
    }
  }

  const args = parts.slice(pathIndex).join(' ');

  return { commandToExecute, args, canonicalPath };
};

export const countArgs = (args: string): number => {
  const trimmed = args.trim();
  if (trimmed === '') {
    return 0;
  }
  return trimmed.split(/\s+/).length;
};

export const validateArgs = (
  args: string,
  argsSpec: ArgsSpec | undefined,
  commandPath: string[],
): string | undefined => {
  if (!argsSpec) {
    return undefined;
  }

  const argCount = countArgs(args);
  const min = argsSpec.min ?? 0;
  const max = argsSpec.max;
  const commandName = `/${commandPath.join(' ')}`;

  if (argCount < min) {
    if (min === 1) {
      return `${commandName} requires at least 1 argument.`;
    }
    return `${commandName} requires at least ${min} arguments, but got ${argCount}.`;
  }

  if (max !== undefined && argCount > max) {
    if (max === 0) {
      return `${commandName} does not accept any arguments.`;
    }
    if (max === 1) {
      return `${commandName} accepts at most 1 argument, but got ${argCount}.`;
    }
    return `${commandName} accepts at most ${max} arguments, but got ${argCount}.`;
  }

  return undefined;
};
