# Qwen 0.5B op de VPS

## Status

Aanvaard. Vult ADR 0001 en ADR 0003 aan voor de gepubliceerde machine.

## Context

De chat praat met het lokale model `qwen`. `qwen/Modelfile` bouwde dat model uit `qwen2.5:3b`. Op de VPS heeft de machine één CPU en minder dan 1 GB RAM. Daar bleef een kort antwoord van 3B langer dan twee minuten uit, en 1.5B kwam binnen drie minuten niet tot een token. De route brak de stream na 25 seconden af. De bezoeker zag: het antwoord lukte niet.

`qwen2.5:0.5b` laadt op die machine, en een warme vraag over het recruiterblad is in een paar seconden klaar. Een koude start van hetzelfde blad duurt ongeveer 40 seconden.

## Besluit

`qwen/Modelfile` neemt `qwen2.5:0.5b` als basis. `AI_MODEL` blijft `qwen`. De sessie wacht 70 seconden, zodat een koude start nog een antwoord kan geven. Nginx laat `/api/chat` 300 seconden open.

## Gevolgen

Het kleinere model kan feiten uit het blad korter of vlakker navertellen dan 3B. Het antwoord blijft gebonden aan het blad en aan de charter. Een andere `AI_MODEL`-waarde, bijvoorbeeld een cloudnaam, bestaat niet in Ollama. De route toont dan dezelfde vaste zin.
