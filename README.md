# MP Buscador

Uma extensão de navegador poderosa que pesquisa produtos em múltiplos sites de e-commerce simultaneamente, retornando preços e dados consolidados para facilitar a comparação e a tomada de decisão. 

![MP Buscador Preview](image.png)

## O Projeto

O **MP Buscador** foi criado para otimizar o fluxo de busca de preços em diferentes marketplaces e fontes. Integrado ao **Side Panel** (Painel Lateral) do seu navegador, ele permite que você faça pesquisas globais comparativas sem precisar sair da aba atual ou abrir dezenas de guias. 

Você pode gerenciar em quais sites habilitados deseja realizar a pesquisa. A extensão faz o trabalho pesado operando em background via rotinas de Web Scraping cliente-side para agregar e organizar os resultados num único dashboard local.

Também há suporte nativo para salvar o histórico de pesquisas recentes e gerar relatórios em **PDF**.

<div style="display: flex; gap: 10px;">
  <img src="image-1.png" alt="MP Buscador Results" width="49%" />
  <img src="image-2.png" alt="MP Buscador History" width="49%" />
</div>

## Arquitetura e Desafios (Technical View)

1. **Service Workers e Assincronicidade (Manifest V3)**
   A aplicação é orientada a eventos. O Front-end interage com o background (`background.js`) disparando intenções de busca via Mensageria do navegador. O worker coordena as requisições em paralelo e notifica a interface gráfica reativamente perante o status de cada scrap.

2. **Gerenciamento de Estado Avançado e Persistência**
   Utilizando intensivamente a API nativa (`chrome.storage.local` e `chrome.storage.sync`), a extensão hidrata configurações de busca, sites favoritos e cache dos resultados de pesquisas em memória não-volátil para garantir transições com a filosofia Zero-Loading.

3. **Geração de Relatórios no Cliente (PDF)**
   Para facilitar a extração de inteligência de mercado ou a elaboração de documentações de orçamentos, o projeto incorpora as libs `jspdf` e `jspdf-autotable`. A criação do documento em PDF é gerada unicamente no hardware local, com privacidade e sem envio dos dados a servidores de terceiros.

4. **Design System Escalável (Material UI)**
   Construído do zero usando os componentes do **MUI (Material UI)** e o motor de injeção de CSS-in-JS (Emotion), obtendo como resultado um Design consistente, robusto, adaptável a temas variados e com alta legibilidade.

## Stack Tecnológica

- **Front-end UI**: React.js 19
- **Linguagem**: TypeScript (Interfaces e Genéricos rigorosos)
- **Design Framework**: Material UI (MUI) + Emotion (+ ícones fluentes)
- **Documentação Local**: jsPDF & AutoTable
- **Tooling**: Vite.js (Fast builds e dev sever OOTB)
- **Core APIs**: Chrome Extension API (`chrome.sidePanel`, `chrome.storage`, `chrome.runtime`)


## Licença e Direitos Autorais

**[Aviso de Copyright]**
Este projeto é provido como código fechado (Closed Source), disponibilizado publicamente no repositório **apenas** para efeitos demonstrativos e de avaliação em portfólio. O código-fonte não pode ser copiado, clonado, reutilizado, modificado ou comercializado para propósitos pessoais ou comerciais. Todos os direitos reservados. Leia mais em [LICENSE](LICENSE).
