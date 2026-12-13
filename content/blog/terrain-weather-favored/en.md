---
title: "Dragon and Wizards: Arcana — How Terrain and Weather Change Costs (the 'Favored' Rule)"
description: Every monster has a favored terrain and weather. Learn how a matching field makes it one energy cheaper, and how field cards rewrite the board.
date: 2026-12-13
category: game
---

Last time I covered the eight attributes, which decide fights directly. This post covers the other pillar: **terrain and weather**, and each monster's **"favored" conditions**.

> Rules and numbers are still in development and may change.

## The field is set at the start of a match

When a match begins, the field's **terrain** and **weather** are chosen at random.

- Terrain: Cliff, Rocky Mountain, Swamp, Wasteland, Forest, Volcano, Old Castle, Ruins (8 types)
- Weather: Clear, Cloudy, Storm (3 types)

You can check the current field on the board.

## A matching "favored" condition costs one less energy

Every monster has a favored terrain and weather. For example:

| Monster | Cost | Favored |
|---|---|---|
| Griffon | 1 | Cliff / Clear |
| Stone Golem | 2 | Rocky Mountain / Cloudy |
| Red Dragon | 3 | Volcano / Storm |
| Grand Stargazer | 3 | Old Castle / Cloudy |

![Griffon](/assets/images/cards/monster-griffon.jpg) ![Stone Golem](/assets/images/cards/monster-stone-golem.jpg) ![Red Dragon](/assets/images/cards/monster-red-dragon.jpg) ![Grand Stargazer](/assets/images/cards/monster-wizard.jpg)

If **either** the field's terrain **or** its weather matches the monster's favored condition, the monster costs **one less energy** (never below 1). The Griffon already costs 1, so it stays at 1 even when it matches.

For example, on a "Volcano / Clear" field, the Red Dragon (favored: Volcano / Storm) matches only on terrain, so its cost drops from 3 to 2. Both do not have to match.

## Field cards rewrite the board

The deck contains four field cards. Playing one from your hand rewrites the terrain and weather to that card's values.

| Field card | Terrain / Weather | Bonus when you swap it in |
|---|---|---|
| Sunlit Meadow | Meadow / Clear | Restore 2 of your HP |
| Stormy Cliff | Cliff / Storm | Deal 2 damage to the opponent |
| Overcast Wasteland | Wasteland / Cloudy | Draw 1 card |
| Sunken Ancient Temple | Seabed / Clear | Return 1 energy from your graveyard to your hand |

![Sunlit Meadow](/assets/images/cards/situation-meadow.jpg) ![Stormy Cliff](/assets/images/cards/situation-storm-cliff.jpg) ![Overcast Wasteland](/assets/images/cards/situation-wasteland.jpg) ![Sunken Ancient Temple](/assets/images/cards/situation-seabed.jpg)

The bonus triggers only when you play the card from your hand to swap the field. Note that no monster currently favors Meadow or Seabed, so with those two cards only the weather can give a discount.

## An item that only moves the weather

The item **Stellar Grimoire** improves the weather by one step, in the order Storm → Cloudy → Clear. The terrain does not change. It helps when you want a Clear- or Cloudy-favoring monster to come out cheaper.

## Thinking about when to use it

- **Swap to fit your hand**: if your hand holds several monsters favoring one field, that field card is worth playing.
- **The bonus can be enough**: Stormy Cliff deals 2 damage and Sunlit Meadow heals 2, so they are useful even when the board change itself does not matter.
- **The opponent rewrites it too**: the CPU also plays field cards, so don't rely too heavily on the current field.

If attributes decide who wins a fight, terrain and weather decide when you can afford to play. Try it in the demo and see how your hand fits the field.

Play the demo here: [Games page](/en/games/)
