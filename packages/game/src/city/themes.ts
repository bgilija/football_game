import type { CityTheme } from '@pk/content/cities';

export type HouseShape = 'gable' | 'steep' | 'flat' | 'dome' | 'tower' | 'curved' | 'hut';
export type TreeShape = 'round' | 'pine' | 'palm' | 'acacia' | 'cypress' | 'cherry';

/** Colours and shapes of a city. The places stay the same, everything around them changes. */
export interface Look {
  readonly ground: number;
  readonly ground2: number;
  readonly pavement: number;
  readonly road: number;
  readonly walls: readonly [number, number, number];
  readonly roofs: readonly [number, number];
  readonly house: HouseShape;
  readonly tree: TreeShape;
  readonly leaf: number;
}

export const LOOKS: Readonly<Record<CityTheme, Look>> = {
  brick: {
    ground: 0x4f8a4c,
    ground2: 0x47803f,
    pavement: 0xa9a59a,
    road: 0x4a4f58,
    walls: [0xa8553f, 0x8f4635, 0xc98f6a],
    roofs: [0x4d5566, 0x3c4354],
    house: 'gable',
    tree: 'round',
    leaf: 0x3f7a3a,
  },
  central: {
    ground: 0x5d9a54,
    ground2: 0x549049,
    pavement: 0xb9b1a0,
    road: 0x565a63,
    walls: [0xe9dcbc, 0xd9c49a, 0xe8c9b0],
    roofs: [0xa34a36, 0x8a3d2d],
    house: 'steep',
    tree: 'round',
    leaf: 0x3d7d44,
  },
  mediterranean: {
    ground: 0x9aa35c,
    ground2: 0x8d9850,
    pavement: 0xd9c9a4,
    road: 0x7a7468,
    walls: [0xf3e6cf, 0xefc9a0, 0xe8a987],
    roofs: [0xcf6f43, 0xb85c36],
    house: 'gable',
    tree: 'cypress',
    leaf: 0x3f6b3c,
  },
  balkan: {
    ground: 0x5f9a50,
    ground2: 0x558f46,
    pavement: 0xbdb39c,
    road: 0x595c62,
    walls: [0xf4efdf, 0xe9d9b4, 0xd8e0d0],
    roofs: [0xc4593a, 0xa84a30],
    house: 'gable',
    tree: 'round',
    leaf: 0x3b7f3f,
  },
  nordic: {
    ground: 0x6f9c78,
    ground2: 0x86ad8f,
    pavement: 0xb4bcc0,
    road: 0x505862,
    walls: [0xb23a36, 0xe0b04a, 0x4a7fa8],
    roofs: [0x3f474f, 0x596570],
    house: 'steep',
    tree: 'pine',
    leaf: 0x2f5f4a,
  },
  eastern: {
    ground: 0x7a9a5c,
    ground2: 0x6e8f52,
    pavement: 0xaaa79f,
    road: 0x53565e,
    walls: [0xd5d0c4, 0xb9c4cc, 0xe3c98f],
    roofs: [0x3f7f8a, 0xc8922e],
    house: 'dome',
    tree: 'pine',
    leaf: 0x3a6a45,
  },
  desert: {
    ground: 0xd8b878,
    ground2: 0xcdab69,
    pavement: 0xe8d3a4,
    road: 0x8a7a62,
    walls: [0xf0ddb4, 0xe2c08c, 0xd9a876],
    roofs: [0x3f9aa0, 0xe8cf9a],
    house: 'dome',
    tree: 'palm',
    leaf: 0x5a8f45,
  },
  savanna: {
    ground: 0xc9a55a,
    ground2: 0xbd984d,
    pavement: 0xd9b884,
    road: 0x9a6a45,
    walls: [0xd98f5a, 0xe9c48a, 0xb5653f],
    roofs: [0x9a7a4a, 0x7f6238],
    house: 'hut',
    tree: 'acacia',
    leaf: 0x6d8a3a,
  },
  tropical: {
    ground: 0x4fa35a,
    ground2: 0x46974f,
    pavement: 0xd9cfa8,
    road: 0x5f6a66,
    walls: [0x7fd0c4, 0xf6e2a4, 0xf0a0a8],
    roofs: [0xb0683c, 0xd98a4a],
    house: 'hut',
    tree: 'palm',
    leaf: 0x3f9a4a,
  },
  latin: {
    ground: 0x74a552,
    ground2: 0x699a48,
    pavement: 0xd8c2a0,
    road: 0x6a625c,
    walls: [0xf0a13f, 0x5fb3b8, 0xe0688a],
    roofs: [0xb5553a, 0xf3e6cf],
    house: 'flat',
    tree: 'palm',
    leaf: 0x3f8a45,
  },
  metropolis: {
    ground: 0x5a9160,
    ground2: 0x508656,
    pavement: 0xb3b8bd,
    road: 0x454b55,
    walls: [0x8fa3b5, 0xb8a58f, 0x6a7f95],
    roofs: [0x4f5f70, 0x3c4a5a],
    house: 'tower',
    tree: 'round',
    leaf: 0x3a7a46,
  },
  farEast: {
    ground: 0x6aa062,
    ground2: 0x5f9558,
    pavement: 0xc4c0b8,
    road: 0x50535c,
    walls: [0xf1ece0, 0xd9d0c0, 0xc94f4a],
    roofs: [0x3c4f66, 0x4a6a5a],
    house: 'curved',
    tree: 'cherry',
    leaf: 0xf0a8bd,
  },
};
