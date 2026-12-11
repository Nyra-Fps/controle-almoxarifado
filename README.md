# Controle de Almoxarifado

Sistema web front-end para controle de estoque, saldo mínimo, rastreabilidade de movimentações e acesso simulado por matrícula e senha.

## Funcionalidades Implementadas
- **Autenticação por matrícula e senha** com sessão persistente no navegador (`localStorage`).
- **Perfis de acesso (`ADMIN` e `OPERADOR`):** exclusão de materiais e gestão de funcionários restritas a administradores.
- **Cadastro e edição de materiais:** código/SKU único, unidade de medida, estoque mínimo e localização.
- **Movimentações (Entrada e Saída):** validação de saldo disponível, histórico completo e registro do operador responsável.
- **Indicadores e filtros:** KPIs de estoque, alerta para itens zerados ou abaixo do mínimo e busca em tempo real.
- **Exportação e backup:** exportação para CSV (compatível com Excel) e backup/restauração em JSON.

## Próximas Melhorias Planejadas
- Campo dinâmico de **Fornecedor / Origem** em entradas e **Destinatário / Setor** em saídas.
- Publicação via **GitHub Pages**.

## Aviso Técnico
Este projeto roda 100% no front-end (HTML, CSS e JavaScript puro) com armazenamento local (`localStorage`), voltado para fins educacionais, testes e simulação operacional.
