import examples from '../../contract/examples.v1.json' with { type: 'json' };

// The backend bootstrap example predates the required password availability flag.
const fixtures = {
  ...examples.fixtures,
  bootstrap: { value: { password_login_available: false, ...examples.fixtures.bootstrap.value } },
};
export type Fixtures = typeof fixtures;
export type FixtureName = keyof Fixtures;

/** A fresh copy of a frozen contract fixture, safe to modify in one test. */
export function fixture<T extends FixtureName>(name: T): Fixtures[T]['value'] {
  return structuredClone(fixtures[name].value);
}
