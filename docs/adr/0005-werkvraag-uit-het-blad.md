# Werkvraag uit het blad

## Status

Aanvaard. Vult ADR 0003 aan voor één vraagsoort.

## Context

De chat stuurt het recruiterblad naar `qwen2.5:0.5b`. Op `waar heb je gewerkt` gaf dat model een antwoord dat niet bij de vraag hoorde: soms de huidige rol, soms een herhaalde projectnaam. Het blad noemde de huidige opdracht en de projecten, niet de werkgevers als eigen regels. Een aangescherpte prompt hield de 0.5B nog steeds bij Van Meijel, of liet haar lussen.

## Besluit

`recruiter.txt` krijgt `werkgever`-regels, nieuwste eerst. Vraagt de bezoeker waar die persoon heeft gewerkt, of naar werkervaring, loopbaan of werkgevers, dan zet het domain die regels om in een antwoord in de ik-vorm. De sessie streamt die zin en roept het model niet aan. Andere vragen blijven bij het model, met hetzelfde blad.

## Gevolgen

Een werkplekvraag hangt niet meer af van hoe de 0.5B het blad navertelt. Het antwoord blijft gebonden aan het blad. Een blad zonder `werkgever` blijft leesbaar; dan gaat ook die vraag naar het model.
