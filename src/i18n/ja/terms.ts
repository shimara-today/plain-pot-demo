/** 用語と、その説明。装備、敵、レリックの名前。言葉の決まりは docs/TERMS.md */
import { e } from '../entry.ts';

export const terms = {
  title: e('素の釜', 'ゲーム名'),

  course: e('コース', '用語'),
  stew: e('煮', '用語'),
  fight: e('戦', '用語'),
  hp: e('体力', '用語'),
  durability: e('耐久', '用語'),
  camp: e('小釜', '用語、小釜の画面の題'),
  cauldron: e('大釜', '用語'),
  repair: e('直す', '用語'),
  craft: e('作る', '用語'),
  relic: e('レリック', '用語'),
  codex: e('図鑑', '用語'),

  block: e('守り', '印の名前'),
  'block.about': e('使ったターンの攻撃をすぐ防ぐ。ターンの終わりに消える。', '守りの印と、遊び方'),
  weak: e('ひるみ', '印の名前'),
  'weak.about': e('[block]で防がれた分だけ、次のターンの攻撃が下がる。', 'ひるみの印と、遊び方'),

  'mat.fang': e('牙', '素材'),
  'mat.hide': e('皮', '素材'),
  'mat.core': e('核', '素材'),

  'enemy.slime': e('スライム', '敵'),
  'enemy.wolf': e('オオカミ', '敵'),
  'enemy.boar': e('イノシシ', '敵'),
  'enemy.turtle': e('オオガメ', '敵'),
  'enemy.lizard': e('火トカゲ', '敵'),
  'enemy.dragon': e('ドラゴン', '敵'),

  'gear.sword': e('剣', '装備'),
  'gear.shield': e('盾', '装備'),
  'gear.wand': e('杖', '装備'),
  'gear.spike': e('棘の盾', '装備'),
  'gear.flame': e('炎の剣', '装備'),
  'gear.tonic': e('癒しの壺', '装備'),
  'gear.fist': e('素手', '装備'),

  'series.fang': e('牙', 'レリックの系統'),
  'series.hide': e('皮', 'レリックの系統'),
  'series.core': e('核', 'レリックの系統'),
  'series.mix': e('混ざり', 'レリックの系統'),

  'relic.fang1': e('牙の首飾り', 'レリック'),
  'relic.fang2': e('血を吸う牙', 'レリック'),
  'relic.fang3': e('竜の牙', 'レリック'),
  'relic.hide1': e('毛皮の胴着', 'レリック'),
  'relic.hide2': e('狩人の革袋', 'レリック'),
  'relic.hide3': e('鱗の外套', 'レリック'),
  'relic.core1': e('火種', 'レリック'),
  'relic.core2': e('熾火の輪', 'レリック'),
  'relic.core3': e('心臓炉', 'レリック'),
  'relic.mix1': e('継ぎはぎ人形', 'レリック'),
  'relic.mix2': e('錬金術師の匙', 'レリック'),
  'relic.mix3': e('賢者の石', 'レリック'),
};
