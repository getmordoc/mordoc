import Markdoc from '@markdoc/markdoc';
import type { Config, Node, ValidateError, ValidationError } from '@markdoc/markdoc';
import type { BuildProblem, BuildReport } from '../build-report.js';

/*
 * Mordoc works with Markdoc's own validation results: `Markdoc.validate()`
 * returns a list of `ValidateError`s, each holding a `ValidationError` (its
 * level, from `warning` to `critical`, and its message) and the location it
 * was found at. Texts are parsed with their file path, so the location names
 * the file. Markdoc never throws for validation; Mordoc decides what to do
 * with the list.
 */

/**
 * A link or button can't sit inside another link or button: one click can
 * only go to one place, and HTML doesn't allow it either. Markdoc lets any
 * tag sit inside a link, so the link node, the link tag and the button tag
 * each use this rule in their `validate()`, which gets the parents Markdoc
 * passes along as `config.validation.parents`.
 */
export function notInsideClickable(
  what: string,
): (node: Node, config: Config) => ValidationError[] {
  return (_node, config) => {
    const parents = config.validation?.parents ?? [];
    const insideClickable = parents.some(
      (parent) =>
        parent.type === 'link' ||
        (parent.type === 'tag' && (parent.tag === 'link' || parent.tag === 'button')),
    );
    if (!insideClickable) return [];
    return [
      {
        id: 'clickable-inside-clickable',
        level: 'critical',
        message: `A ${what} can't be placed inside a link or a button, because one click can only go to one place.`,
      },
    ];
  };
}

/** Turns one Markdoc result into a problem in the report. */
function toBuildProblem(result: ValidateError): BuildProblem {
  return {
    file: result.location?.file,
    // Markdoc counts lines from 0; editors count from 1.
    line: (result.location?.start.line ?? result.lines[0] ?? 0) + 1,
    level: result.error.level,
    message: result.error.message,
  };
}

/**
 * Validates Markdoc texts — the pages and the texts for the API reference —
 * and adds the results to the report of the run.
 */
export class ContentValidator {
  constructor(private readonly report: BuildReport) {}

  /** Validates one parsed text with the config it will be transformed with. */
  validate(ast: Node, config: Config): void {
    for (const result of Markdoc.validate(ast, config)) this.report.add(toBuildProblem(result));
  }

  /**
   * Validates one description in a spec file, such as the description of an
   * operation. The description is parsed on its own, so Markdoc's line
   * counts from its start, not from the start of the spec file: the problem
   * names the spec file without a line, and the place of the description
   * before its message, such as `operation createPayment: …`.
   */
  validateSpecDescription(ast: Node, config: Config, specFile: string, place: string): void {
    for (const result of Markdoc.validate(ast, config)) {
      this.report.add({
        file: specFile,
        level: result.error.level,
        message: `${place}: ${result.error.message}`,
      });
    }
  }
}
