/**
 * The engine is pure TypeScript with no React Native imports, so it is tested
 * in a plain Node environment with ts-jest. That keeps the suite fast and free
 * of native-module mocking.
 */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.test.ts'],
  collectCoverageFrom: [
    'src/engine/**/*.ts',
    'src/store/**/*.ts',
    '!src/**/*.test.ts',
    '!src/engine/index.ts',
  ],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          strict: true,
          esModuleInterop: true,
          types: ['jest', 'node'],
          lib: ['es2020'],
          target: 'es2020',
          module: 'commonjs',
        },
      },
    ],
  },
};
