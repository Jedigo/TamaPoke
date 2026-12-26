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
    'punch': ['Punch', 'Chop', 'MultiStrike', 'Uppercut', 'Strike', 'Shoot'], 'claw': ['Slice', 'MultiScratch', 'MultiStrike', 'Slap', 'Strike', 'Shoot'],
    'impact': ['Slam', 'Kick', 'Stomp', 'Strike', 'Shoot'], 'stab': ['Jab', 'Strike', 'Shoot'], 'bite': ['Strike', 'Shoot'],
    'dive': ['RearUp', 'Shoot'], 'quake': ['Stomp', 'Rumble', 'Slam', 'Strike', 'Shoot'], 'whip': ['TailWhip', 'Shoot'], 'wave': ['Shoot'], 'bone': ['Punch', 'Strike'],
    'rock': ['Special0', 'Slam', 'Punch', 'MultiStrike', 'Shoot'], 'dragon': ['Special0', 'MultiStrike', 'Shoot'],
}
OWN = {15: ['Jab'], 31: ['Shoot'], 35: ['Dance'], 36: ['Dance'], 58: ['SpAttack'], 59: ['Rumble'], 61: ['Shoot'], 77: ['RearUp'], 78: ['RearUp'], 98: ['Slam'], 99: ['Strike'],
       111: ['Stomp'], 114: ['Shake'], 118: ['RearUp'], 119: ['RearUp'], 138: ['Shoot'], 147: ['SpAttack'], 150: ['Shoot']}
# Swing (a spin on the spot) is not wanted anywhere (user, 2026-12-25). Without it these have nothing that
# suits the attack better than their Attack, which they keep:
AS_IT_IS = {4, 14, 16, 17, 18, 21, 22, 50, 51, 91, 100, 101, 132, 133}
# offered before and taken back: the studio removes them where they were kept as offered. { dex: speed }
WITHDRAWN = {4: 0.7, 14: 0.5, 15: 0.5, 16: 0.5, 17: 0.5, 18: 0.5, 21: 0.5, 22: 0.5, 27: 0.7, 28: 0.7, 31: 0.7, 32: 0.5, 33: 0.5, 34: 0.5, 35: 0.7, 36: 0.7, 41: 0.5, 42: 0.5, 50: 0.7, 51: 0.7, 58: 0.7, 62: 0.5, 77: 0.7, 86: 0.7, 90: 0.5, 91: 0.5, 95: 0.7, 100: 0.7, 101: 0.7, 108: 0.5, 111: 0.5, 114: 0.7, 118: 0.7, 119: 0.7, 132: 0.7, 133: 0.5, 147: 0.7}


# set in the studio once, without a question: what the player asked for
ASKED = [{'dex': 150, 'ids': ['fight.charged'], 'entry': {'anim': 'Shoot', 'speed': 0.7}}]


def source(d, name):
    seen = set()
    while d.get(name, {}).get('of') and name not in seen:
        seen.add(name)
        name = d[name]['of']
    return name


def charged(n, m):
    if n in AS_IT_IS:
        return None
    d = read(n, False)
    same = {source(d, 'Attack'), source(d, 'Charge'), 'Rotate', 'Idle', 'Walk'}
    for name in [*OWN.get(n, []), *PICK.get(m['fx'], []), 'Shoot']:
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
    json.dump({'format': 'tamapoke-suggest', 'items': out, 'asked': ASKED,
               'withdrawn': [{'dex': n, 'ids': ['fight.charged'], 'entry': {'anim': 'Swing', 'speed': v}} for n, v in WITHDRAWN.items()]}, open(os.path.join(HERE, '..', 'app', 'suggest.json'), 'w'), separators=(',', ':'))
    return out


if __name__ == '__main__':
    print(len(main()), 'suggestions')
