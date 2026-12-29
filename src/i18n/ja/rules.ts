/** 効果と遊び方の説明。数値の意味は正確に書く */
import { e } from '../entry.ts';

export const rules = {
  'help.title1': e('装備を1つ使うと、敵も動く。使うたびに[durability]が減る。', 'タイトルの遊び方'),
  'help.title2': e('素材は[camp]で使うか、残して[cauldron]へ。残すほど良い[relic]が出る。', 'タイトルの遊び方'),
  'help.title3': e('7[fight]で1[stew]、3[stew]で1[course]。敵は[stew]ごとに強くなる。', 'タイトルの遊び方'),
  'help.title4': e('[course]が終わると[relic]はなくなり、[codex]にだけ残る。', 'タイトルの遊び方'),
  'help.battle1': e('敵を選び、使う装備を押す。敵の上に、次の行動が出ている。', '戦闘の遊び方'),
  'help.battle2': e('演出の途中で押すと早送り。', '戦闘の遊び方'),
  'help.camp.repairSame': e('同じ素材{n}つで装備を1つ[repair]。', '小釜の遊び方（素材が2つ要る時）'),
  'help.camp.repairOne': e('素材{n}つで装備を1つ[repair]。', '小釜の遊び方（素材が1つで済む時）'),
  'help.camp.bonus': e('最大[durability]も{n}増える。', '小釜の遊び方'),
  'help.camp.craft': e('違う素材2つで新しい装備を[craft]。', '小釜の遊び方'),
  'help.camp.edit': e('素材を入れずに装備を押すと、並べ替えと、捨てることができる。', '小釜の遊び方'),
  'help.camp.keep': e('使わずに残した素材は、[stew]の最後に[cauldron]へ入る。', '小釜の遊び方'),

  'eff.atk': e('攻撃{n}', '装備の効果'),
  'eff.all': e('全体に{n}', '装備の効果'),
  'eff.block': e('[block]{n}', '装備の効果'),
  'eff.heal': e('回復{n}', '装備の効果'),
  'eff.thorns': e('[thorns]+{n}', '装備の効果'),

  'style.guard.about': e('[block]のある装備の[block]+{block}。[fight]の始めに[thorns]{thorns}。', '流儀の効果'),
  'style.blood.about': e('装備で攻撃するたび[hp]+{heal}。最大[hp]-{down}。', '流儀の効果'),
  'style.staff.about': e('全体への攻撃+{n}。', '流儀の効果'),
  'style.smith.about': e('[repair]、[reforge]たびに、最大[durability]がさらに+{n}。', '流儀の効果'),
  'style.fist.about': e('素手の攻撃+{n}。装備の枠は{slots}つ。', '流儀の効果'),
  'style.last.about': e('装備が壊れる一振りは、効果が{n}倍。', '流儀の効果'),

  'relic.fang1.about': e('攻撃のダメージ+1', 'レリックの効果'),
  'relic.fang2.about': e('敵を倒すと[hp]+3', 'レリックの効果'),
  'relic.fang3.about': e('[fight]ごとに最初の攻撃が2倍', 'レリックの効果'),
  'relic.hide1.about': e('最大[hp]+6', 'レリックの効果'),
  'relic.hide2.about': e('[stew]の最初に牙、皮、核を1つずつ持つ', 'レリックの効果'),
  'relic.hide3.about': e('受ける攻撃-1', 'レリックの効果'),
  'relic.core1.about': e('[stew]の最初に核を2つ持つ', 'レリックの効果'),
  'relic.core2.about': e('[camp]で[craft]装備の[durability]が5になる', 'レリックの効果'),
  'relic.core3.about': e('[repair]素材が1つで済む', 'レリックの効果'),
  'relic.mix1.about': e('最初の装備の[durability]+1', 'レリックの効果'),
  'relic.mix2.about': e('勝つたびに素材がもう1つ出る', 'レリックの効果'),
  'relic.mix3.about': e('1回だけ[hp]半分で起き上がる', 'レリックの効果'),
};
