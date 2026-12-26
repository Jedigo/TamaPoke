#!/usr/bin/env python3
"""Writes app/suggest.json: what the Animation Studio offers to look through (Keep / Change).
Nothing in it is used by a game until the player keeps it.

- idle: the calm idle of custom_anims.py, for those that have one
- charged: for the charged attack each species has in the game, the most fitting of its own
  animations that is neither its Attack nor its Charge again
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from custom_anims import CUSTOM  # noqa: E402
from pack_native import folder, read  # noqa: E402

# by the look of the attack: its own ones first, then those every species has
PICK = {
    'bolt': ['Shock', 'Emit', 'Shoot'], 'poison': ['Gas', 'Shoot'], 'psychic': ['SpAttack', 'Shoot'], 'ghost': ['SpAttack', 'Shoot'],
    'punch': ['Punch', 'Chop', 'MultiStrike', 'Uppercut', 'Strike', 'Swing'], 'claw': ['Slice', 'MultiScratch', 'MultiStrike', 'Slap', 'Strike', 'Swing'],
    'impact': ['Slam', 'Kick', 'Stomp', 'Strike', 'Swing'], 'stab': ['Jab', 'Strike', 'Swing'], 'bite': ['Strike', 'Shoot', 'Swing'],
    'dive': ['RearUp', 'Swing'], 'quake': ['Stomp', 'Rumble', 'Slam', 'Swing'], 'whip': ['TailWhip', 'Swing'], 'wave': ['Swing'], 'bone': ['Punch', 'Strike', 'Swing'],
    'rock': ['Special0', 'Slam', 'Punch', 'MultiStrike', 'Shoot'], 'dragon': ['Special0', 'MultiStrike', 'Shoot'],
}
OWN = {58: ['Swing'], 77: ['Swing'], 59: ['Rumble'], 78: ['RearUp'], 61: ['Shoot'], 138: ['Shoot'], 98: ['Slam'], 99: ['Strike', 'Swing']}


def source(d, name):
    seen = set()
    while d.get(name, {}).get('of') and name not in seen:
        seen.add(name)
        name = d[name]['of']
    return name


def charged(n, m):
    d = read(n, False)
    same = {source(d, 'Attack'), source(d, 'Charge'), 'Rotate', 'Idle', 'Walk'}
    for name in [*OWN.get(n, []), *PICK.get(m['fx'], []), 'Shoot', 'Swing']:
        if name in d and source(d, name) not in same:
            a = d[source(d, name)]
            ms = [t * 1000 / 60 for t in a['ticks']]
            hit = sum(ms[:a['hit']]) if a['hit'] is not None else sum(ms) / 3
            # one that runs in lands its blow about when it gets there (420 ms); others at the game's usual pace
            speed = max(0.5, min(1, round(hit / 420, 2))) if m['contact'] else 0.7
            return name, max(speed, round(sum(ms) / 1250, 2) if sum(ms) / speed > 1250 else speed)
    return None


def main():
    moves = json.loads(subprocess.check_output(['node', os.path.join(HERE, 'suggest_moves.mjs')]))
    out = [{'dex': n, 'ids': ['idle', 'look'], 'why': 'A calm idle, made from its own frames', 'entry': {'anim': 'CalmIdle', 'loop': True}} for n, t in CUSTOM.items() if 'CalmIdle' in t]
    for n in range(1, 152):
        got = charged(n, moves[str(n)])
        if got:
            out.append({'dex': n, 'ids': ['fight.charged'], 'why': f'For its charged attack, {moves[str(n)]["move"].title()}', 'entry': {'anim': got[0], 'speed': got[1]}})
    json.dump({'format': 'tamapoke-suggest', 'items': out}, open(os.path.join(HERE, '..', 'app', 'suggest.json'), 'w'), separators=(',', ':'))
    return out


if __name__ == '__main__':
    print(len(main()), 'suggestions')
