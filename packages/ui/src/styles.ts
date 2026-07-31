import { cssVariableName, tokens } from '@hui-xu/ui';

export function globalStyleVariables(): string {
  const variables: string[] = [];
  for (const [name, value] of Object.entries(tokens.colors)) {
    variables.push(`${cssVariableName(name as keyof typeof tokens.colors)}: ${value.light}`);
  }
  return variables.join(';');
}
