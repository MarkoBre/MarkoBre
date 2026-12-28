# Three errors in a Forge log

I was trying to figure out why RAD2 kept stuttering on Minecraft 1.16.5. The startup log flagged an unterminated JSON array in three Ice and Fire files.

| File | Line | Column |
| --- | ---: | ---: |
| `snowy_troll_biomes.json` | 15 | 6 |
| `forest_troll_biomes.json` | 27 | 6 |
| `mountain_troll_biomes.json` | 27 | 6 |

That gave me three files to check. Whether they had anything to do with the stutter was still an open question.

I'd duplicate the instance and try clean copies of those files from the same pack version. Then I'd check the startup log again and play through the same area to see if it still stutters.
