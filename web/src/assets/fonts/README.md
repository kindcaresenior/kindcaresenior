# Fontes locais (TASK-778)

A interface usa estas fontes servidas pela própria instalação, sem pedir nada ao
Google Fonts. Os arquivos são instâncias **estáticas**: os eixos de variação foram
fixados nos valores que a interface usava com o Google Fonts.

| Arquivo | Fonte original | Eixos fixados |
|---|---|---|
| `nunito-sans-regular.woff2` | Nunito Sans 3.101, `NunitoSans[YTLC,opsz,wdth,wght].ttf` | `wght=400`, demais no padrão |
| `nunito-sans-semibold.woff2` | idem | `wght=600`, demais no padrão |
| `nunito-sans-bold.woff2` | idem | `wght=700`, demais no padrão |
| `nunito-sans-italic.woff2` | Nunito Sans 3.101, `NunitoSans-Italic[YTLC,opsz,wdth,wght].ttf` | `wght=400`, demais no padrão |
| `material-symbols-outlined.woff2` | Material Symbols Outlined 2.987, `MaterialSymbolsOutlined[FILL,GRAD,opsz,wght].ttf` | `FILL=0`, `GRAD=0`, `opsz=24`, `wght=400` |

Licenças: [`NUNITO-SANS-OFL.txt`](NUNITO-SANS-OFL.txt) (SIL Open Font License 1.1) e
[`MATERIAL-SYMBOLS-APACHE-2.0.txt`](MATERIAL-SYMBOLS-APACHE-2.0.txt) (Apache License 2.0).

## Cuidados

- Os pesos ficam em arquivos separados, cada um declarado com um único valor de
  `font-weight` no `style.css`. Não troque por um arquivo variável nem declare uma
  faixa (`font-weight: 400 700`): os trechos com `font-medium` (500),
  `font-extrabold` (800) e `font-black` (900) mudariam de aparência.
- O eixo `FILL` dos ícones está fixo em 0, por isso a classe `.fill-icon` não tem
  efeito, como acontecia com o Google Fonts. Ícones preenchidos exigem outro
  arquivo e são uma mudança de design.
- O itálico não é usado hoje e fica disponível para uso futuro; o navegador só o
  baixa quando algum texto em itálico aparece.

## Como gerar de novo

O comando usado para gerar os arquivos atuais não foi registrado. Este é um
procedimento equivalente com o [fontTools](https://github.com/fonttools/fonttools)
(`pip install fonttools brotli`), a partir dos arquivos variáveis dos repositórios
`google/fonts` (`ofl/nunitosans/`) e `google/material-design-icons`
(`variablefont/`):

```bash
# Nunito Sans: um arquivo por peso; "drop" fixa o eixo no valor padrão.
fonttools varLib.instancer "NunitoSans[YTLC,opsz,wdth,wght].ttf" \
  wght=400 opsz=drop wdth=drop YTLC=drop -o nunito-sans-regular.ttf
fonttools ttLib.woff2 compress nunito-sans-regular.ttf   # gera nunito-sans-regular.woff2
# Repita com wght=600 (semibold), wght=700 (bold) e com o arquivo Italic (wght=400).

# Material Symbols Outlined
fonttools varLib.instancer "MaterialSymbolsOutlined[FILL,GRAD,opsz,wght].ttf" \
  FILL=0 GRAD=0 opsz=24 wght=400 -o material-symbols-outlined.ttf
fonttools ttLib.woff2 compress material-symbols-outlined.ttf
```

Depois de gerar, confira no navegador a landing, `/termos`, `/privacidade` e uma
tela do sistema: o texto em Nunito Sans e os ícones desenhados, sem o nome do
ícone em texto. Rode também `npm run test` (o teste `src/__tests__/localFonts.test.ts`
confere os `@font-face` e a ausência de endereços do Google).
