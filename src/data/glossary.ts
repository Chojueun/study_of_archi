import { GlossaryItem } from '../types';

export const glossaryData: GlossaryItem[] = [
  {
    id: 'g1',
    term: '웰포인트 (Well Point)',
    definition: '사질 지반에서 지하수위를 낮추기 위해 파이프 끝에 여과기를 달아 땅속에 박고 진공 펌프로 물을 뽑아내는 공법.',
    category: '토공사',
    volume: "Ⅰ",
    chapter: "03",
    sectionTitle: "토공사 : 일반 사항",
    aliases: ["웰포인트", "Well Point", "웰포인트공법"],
    imageUrl: 'https://picsum.photos/seed/wellpoint/400/300'
  },
  {
    id: 'g2',
    term: '블리딩 (Bleeding)',
    definition: '굳지 않은 콘크리트에서 물이나 미세한 물질이 분리되어 표면으로 떠오르는 현상. 콘크리트의 강도와 수밀성을 저하시킨다.',
    category: '철근콘크리트공사',
    volume: "Ⅲ",
    chapter: "04",
    sectionTitle: "콘크리트 시공, 각종 콘크리트",
    aliases: ["블리딩", "Bleeding"],
    imageUrl: 'https://picsum.photos/seed/bleeding/400/300'
  },
  {
    id: 'g3',
    term: '탑다운 공법 (Top-Down)',
    definition: '지표면에서 지하 1층 구조물을 먼저 시공한 후, 지상과 지하를 동시에 시공해 나가는 역타공법. 도심지 좁은 현장에서 유리하다.',
    category: '건축시공',
    volume: "Ⅷ",
    chapter: "01",
    sectionTitle: "건축시공 총론(Ⅰ)",
    aliases: ["탑다운", "Top-Down", "역타공법", "탑다운공법"],
    imageUrl: 'https://picsum.photos/seed/topdown/400/300'
  },
  {
    id: 'g4',
    term: '더미 (Dummy)',
    definition: '네트워크 공정표에서 작업의 선후 관계(논리적 관계)만을 나타내기 위해 사용하는 가상의 작업. 소요 시간과 자원이 0이다.',
    category: '네트워크 공정표',
    volume: "Ⅸ",
    chapter: "01",
    sectionTitle: "PERT&CPM에 의한 Network 공정표",
    aliases: ["더미", "Dummy", "로지컬 더미", "넘버링 더미"],
    imageUrl: 'https://picsum.photos/seed/dummy/400/300'
  }
];
