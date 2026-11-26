# ISSUE-014 — Período e fuso nos relatórios existentes

**Status:** Aberta

Os relatórios existentes usam `DateRangeRequest`, que calcula o período no fuso da aplicação e aceita até 367 dias inclusivos. A TASK-722a usa o fuso configurado do sistema e um máximo de 366 dias inclusivos.

Avaliar o alinhamento de ocupação, adesão, estoque e nutrição, incluindo padrões, limites, limites de dia em UTC e exportação. Cobrir o comportamento anterior e os limites novos em testes antes de alterar o contrato.
