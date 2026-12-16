module.exports = {
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/src/tests/setup.js'],
  testMatch: ['**/src/tests/**/*.test.js'],
  collectCoverageFrom: [
    'src/config/**/*.js',
    'src/constants/**/*.js',
    'src/controllers/**/*.js',
    'src/helpers/**/*.js',
    'src/middleware/**/*.js',
    'src/models/**/*.js',
    'src/routes/**/*.js',
    'src/services/**/*.js',
    'src/utils/**/*.js',
    'src/validators/**/*.js',
    'src/app.js',
    '!src/config/db.js',
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 90,
      lines: 90,
      statements: 90,
    },
  },
  testTimeout: 30000,
  verbose: true,
};
