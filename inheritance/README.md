# Faraid · فرائض

**[Open in English](https://lifesavcer.github.io/inheritance/?lang=en)** · **[افتح الحاسبة بالعربية](https://lifesavcer.github.io/inheritance/?lang=ar)** · [Tests](../tests/inheritance.mjs)

Learn how a change in family composition changes an inheritance share. Choose a worked example, change one relative and compare the reasoning. The app shows fractions for each group and each person, including the reason an entered relative may receive no share.

[![Arabic example with one wife, one son and two daughters](preview.png)](https://lifesavcer.github.io/inheritance/?lang=ar)

## Try it

1. Select **Wife, son & two daughters**. On a net estate of 120,000, the wife receives 15,000, the son 52,500 and each daughter 26,250 under this model.
2. Clear the amounts to explore fractions alone. Use the same currency throughout if entering money.
3. For an independent check, let another person enter the relatives on the same device without seeing the first list. Differences pause the calculation until you reconcile the lists or start over. Matching counts cannot verify eligibility, ownership, amounts or omissions common to both lists.

## Scope

**For education only.** A qualified local authority should establish the eligible heirs, applicable law, property and obligations before any distribution. The calculator cannot issue a fatwa or a legal determination. No independent scholarly certification is claimed.

The model covers a surviving husband or up to four wives, parents, sons, daughters, full siblings and maternal and paternal half-siblings. Enter relatives alive at the time of death, including siblings who might be excluded by another relative.

Stop if there are grandparents, grandchildren or other potential heirs, a pregnancy, a missing person, successive deaths, a compulsory bequest, an impediment to inheritance or a dispute. The interface asks you to check this explicitly. It cannot discover omitted information. Cases with no relatives or only a spouse are unsupported.

## Method and sources

- Start with the deceased’s own assets. Deduct funeral expenses and debts, then any independently verified valid non-heir bequest within one third of the remainder. The app never deducts a third automatically.
- The model applies fixed shares, then assigns any residue to the appropriate group. It covers proportional reduction (*awl*), return of surplus excluding spouses (*radd*), the two *Umariyya* cases and the shared one-third case (*mushtaraka*).
- Exact fractions govern the calculation. Percentages are rounded for display. Monetary amounts per person round down to two decimal places. Any unallocated rounding balance is shown separately.
- Read [Quran 4:11](https://quran.com/4/11), [4:12](https://quran.com/4/12), [4:176](https://quran.com/4/176) and [Sahih al-Bukhari 6732](https://sunnah.com/bukhari:6732).
- Where approaches differ, the model uses selected rules in UAE Federal Decree-Law No. 41 of 2024, articles 201, 211–233 and 240 ([Arabic PDF](https://uaelegislation.gov.ae/ar/legislations/2770/download#page=54) · [English PDF](https://uaelegislation.gov.ae/en/legislations/2770/download#page=77)). It does not implement any country's complete law.

## Privacy and testing

The app uses no account, analytics or remote calculation service. Inputs stay in page memory. Hosting requests still reach GitHub Pages. Keep printed or exported copies private.

Serve the repository from its root with `python -m http.server 8000 --bind 127.0.0.1` and open [the local app](http://127.0.0.1:8000/inheritance/). Run `node tests/inheritance.mjs` to check the fixtures, rejected inputs and arithmetic consistency. A total of 100% verifies the sum only.

[Report a problem](https://github.com/lifesavcer/lifesavcer.github.io/issues/new) using fictional counts, the expected fractions and a source for the interpretation. Omit real family and financial details.

Developed by [Dr. Msallam Alhamada](https://github.com/lifesavcer) with assistance from OpenAI Codex. Original code is licensed under [GPL-3.0-only](../LICENSE). The bundled [Vazirmatn](https://github.com/rastikerdar/vazirmatn) fonts use the [SIL Open Font License 1.1](FONT-LICENSE.txt).

