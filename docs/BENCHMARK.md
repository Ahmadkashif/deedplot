# What we measured

Two tests: real deeds, to see how well DeedPlot reads, and made-up neighbors with a known mistake, to see how well it finds a clash. Run December 31, 2026. The second test was run again on January 2, 2027, after changes to how two deeds are compared.

## 1. Reading real descriptions

American court opinions often print a whole deed. We took 331 metes and bounds descriptions out of 256 public-domain opinions, set them aside before the reader was finished, and ran them once with the reader frozen.

| | Count |
|---|---:|
| Drawn all the way round | 99 of 331 |
| Left open, because a call could not be read or gives no figures | 232 of 331 |
| Of those drawn, closing within 1 part in 100 | 65 of 99 |
| Of those drawn that state an acreage, within 3% of it | 54 of 87 |
| Calls with figures, read in full | 1,207 of 1,742 |
| **Of those drawn, with a line read wrong and no warning** | **at least 18 of 99** |

The last row is the one to worry about. We compared by eye the 50 drawings that did not close or did not match the stated acres with the printed words. In 18 of them a line had been read wrong without a word about it. The other 49 closed and matched, and we did not read those by eye, so the true count may be higher.

We have since fixed the causes we found. On the same descriptions the reader now draws 91 and closes 68, but they are no longer a fair test, so the first result is the one we publish.

These pages were scanned by machine and have many scanning mistakes in them. A clean copy should read better. We have not measured how much. Check every call against the deed: the program shows the words each call came from.

The opinions are not in this folder, so this test can't be repeated from here. `DATA_LICENSES.md` says where they came from. No opinion we used gave both neighbors' deeds in full together with a surveyor's answer, so **we have not tested the clash on a real pair**.

## 2. Finding the clash

`npm run bench` makes 1,000 pairs of neighbors and changes one figure in a shared line of the neighbor's deed: one digit wrong, or two swapped. The change moves the line at least 8 feet and at most 35% of its length. The seeds start at 200001 and were not used while we built or tuned the first version. On January 2, 2027 we changed the program to go on past a line that is clearly wrong, for reasons that came from other deeds, and ran the same 1,000 pairs again. The found causes went from 985 to 995.

**The simple way** is what a careful person does by hand. To line up: match the pair of lines closest in length. To find the mistake: look only at the neighbor's deed, and ask which single figure would make it close.

| 1,000 pairs, the neighbor uses our name for a corner 60% of the time | DeedPlot | Simple way |
|---|---:|---:|
| Lined up right, first suggestion | 998 | 989 |
| Planted mistake is on the list of possible causes | 995 | 818 |
| Planted mistake is first on the list | 965 | not ranked |
| Its call is the only one on the list | 550 | **679** |
| Most calls on one list | 5 | 8 |
| False alarm on 1,000 pairs with no mistake | 3 | not measured |

When the neighbor never uses our names:

| 1,000 pairs, no shared names | DeedPlot | Simple way |
|---|---:|---:|
| Lined up right, first suggestion | 998 | 989 |
| Planted mistake is on the list | 989 | 816 |
| Planted mistake is first | 962 | not ranked |
| Its call is the only one on the list | 523 | **668** |
| Most calls on one list | 5 | 8 |
| False alarm on 1,000 pairs with no mistake | 3 | not measured |

When the two tracts were surveyed at different times, with different norths and rounding, and no mistake planted:

| 1,000 pairs | DeedPlot | Simple way |
|---|---:|---:|
| Lined up right, 60% shared names | 999 | 922 |
| Lined up right, no shared names | 999 | 930 |

**Where the simple way wins.** Closure alone narrows to one call more often. DeedPlot also asks whether our own deed could be the wrong one, so its list is longer. It shows closure beside each possible cause.

## What this doesn't show

The pairs are made up by us, and so are their mistakes. Real clashes also come from moved corners, two mistakes at once, long-gone trees, and lines nobody walked. No list of figures explains those. Good numbers here mean the method works on the problem it was built for, not that it is right on your deed.
