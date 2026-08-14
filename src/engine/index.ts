/**
 * BinkyCalc calculation engine — public surface.
 *
 * Pure TypeScript. No React, React Native or platform imports anywhere below
 * this file, which is what makes the whole engine unit-testable in plain Node.
 */

export * from './types';
export * from './standards';
export * from './result';
export * from './units';

export * from './data/conductors';
export * from './data/installation';
export * from './data/derating';
export * from './data/protection';
export * from './data/conduit';
export * from './data/maxDemand';

export * from './calc/voltageDrop';
export * from './calc/derating';
export * from './calc/cableSelection';
export * from './calc/maximumDemand';
export * from './calc/conduitFill';
export * from './calc/basics';
export * from './calc/earthFault';

export * from './nlp/parseRequest';
export * from './reference/asnzs3000';

export * from './dataQuality';
