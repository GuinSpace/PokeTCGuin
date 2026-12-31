#!/usr/bin/env python3
"""Gera shell/Jogo.ico e shell/Update.ico.

Jogo.ico: a Pokébola do logo aprovado — geometria e cores do
grupo da Pokébola em jogo/img/logo-poketcguin.svg (círculo
r=58, traço 9, centro r=20/r=8), recortada e ampliada para
preencher o ícone com uma margem pequena.

Update.ico: a MESMA Pokébola, com o selo aprovado do
atualizador no canto inferior direito — círculo verde
(#16A34A) com seta branca para baixo, maior que o selo
anterior. O diâmetro do selo é 37,5% do ícone (12 px no
32x32); nos tamanhos de 32 para baixo o selo fica FIXO no
tamanho do 32 (12 px), ou seja, proporcionalmente maior nos
ícones pequenos p/ continuar legível (16/20/24 levam o mesmo
selo de 12 px do 32, não um selo encolhido).

Os .ico levam entradas PNG com transparência nos tamanhos
que o Windows usa (16, 20, 24, 32, 40, 48, 64, 128, 256).
"""

import io
import struct
from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parent.parent
SAIDA_JOGO = RAIZ / "shell" / "Jogo.ico"
SAIDA_UPDATE = RAIZ / "shell" / "Update.ico"
TAMANHOS = [16, 20, 24, 32, 40, 48, 64, 128, 256]

AZUL_ESCURO = (11, 42, 107, 255)    # #0B2A6B
VERMELHO = (227, 53, 43, 255)       # #E3352B
AZUL = (21, 87, 214, 255)           # #1557D6
BRANCO = (255, 255, 255, 255)
VERDE_SELO = (22, 163, 74, 255)  # #16A34A, selo do update


def desenhar(lado=4096):
    """Pokébola do logo em alta resolução, fundo transparente."""
    img = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Grupo do logo: caixa de 125 (diâmetro externo com o traço).
    # No ícone ele ocupa 92% do lado, centrado.
    escala = lado * 0.92 / 125.0
    centro = lado / 2.0

    def cx(v):  # coordenada do logo (centro em 80) -> imagem
        return centro + (v - 80) * escala

    def caixa(centro_logo, raio):
        return [cx(centro_logo - raio), cx(centro_logo - raio),
                cx(centro_logo + raio), cx(centro_logo + raio)]

    # Traço de 9 centrado no raio: fora 62,5, dentro 53,5.
    d.ellipse(caixa(80, 62.5), fill=AZUL_ESCURO)
    d.ellipse(caixa(80, 53.5), fill=BRANCO)
    # Metade de cima vermelha até o raio 58, como no SVG.
    d.pieslice(caixa(80, 58), start=180, end=360, fill=VERMELHO)
    # Faixa do meio.
    d.rectangle([cx(22), cx(74), cx(138), cx(86)], fill=AZUL_ESCURO)
    # Botão central: contorno 24,5/15,5 e miolo azul r=8.
    d.ellipse(caixa(80, 24.5), fill=AZUL_ESCURO)
    d.ellipse(caixa(80, 15.5), fill=BRANCO)
    d.ellipse(caixa(80, 8), fill=AZUL)
    return img


def montar_ico(base, desenhar_tamanho=None):
    entradas = []
    for tamanho in TAMANHOS:
        if desenhar_tamanho is not None:
            icone = desenhar_tamanho(tamanho)
        else:
            icone = base.resize((tamanho, tamanho), Image.LANCZOS)
        buf = io.BytesIO()
        icone.save(buf, format="PNG", optimize=True)
        entradas.append((tamanho, buf.getvalue()))
    cabecalho = struct.pack("<HHH", 0, 1, len(entradas))
    deslocamento = 6 + 16 * len(entradas)
    diretorio = b""
    dados = b""
    for tamanho, png in entradas:
        diretorio += struct.pack(
            "<BBBBHHII",
            0 if tamanho == 256 else tamanho,
            0 if tamanho == 256 else tamanho,
            0, 0, 1, 32, len(png), deslocamento)
        dados += png
        deslocamento += len(png)
    return cabecalho + diretorio + dados


# Diâmetro do selo do update, em px do tamanho final: 37,5%
# do ícone, mas nunca menor que os 12 px do 32x32 — de 32
# para baixo o selo é fixo (proporcionalmente maior).
def diametro_selo(tamanho):
    return max(12.0, tamanho * 0.375)


def desenhar_update(tamanho):
    """Pokébola + selo verde com seta branca, num tamanho só.

    Desenha em 16x e reduz: o selo de tamanho fixo nos ícones
    pequenos não sairia certo reduzindo um desenho único.
    """
    ss = 16
    lado = tamanho * ss
    img = desenhar(lado)
    d = ImageDraw.Draw(img)
    selo = diametro_selo(tamanho) * ss
    margem = tamanho * 0.015 * ss
    x1 = lado - margem
    y1 = lado - margem
    x0 = x1 - selo
    y0 = y1 - selo
    d.ellipse([x0, y0, x1, y1], fill=VERDE_SELO)
    cx = (x0 + x1) / 2.0
    cy = (y0 + y1) / 2.0
    # Seta branca para baixo: haste + cabeça, centrada no selo.
    haste = selo * 0.11       # meia-largura da haste
    cabeca = selo * 0.30      # meia-largura da cabeça
    topo = cy - selo * 0.32
    ombro = cy + selo * 0.02
    ponta = cy + selo * 0.34
    d.polygon([
        (cx - haste, topo), (cx + haste, topo),
        (cx + haste, ombro), (cx + cabeca, ombro),
        (cx, ponta), (cx - cabeca, ombro),
        (cx - haste, ombro),
    ], fill=BRANCO)
    return img.resize((tamanho, tamanho), Image.LANCZOS)


def main():
    ico = montar_ico(desenhar())
    SAIDA_JOGO.write_bytes(ico)
    print(f"{SAIDA_JOGO} ({len(ico)} bytes, tamanhos {TAMANHOS})")
    ico_update = montar_ico(None, desenhar_update)
    SAIDA_UPDATE.write_bytes(ico_update)
    print(f"{SAIDA_UPDATE} ({len(ico_update)} bytes, "
          f"tamanhos {TAMANHOS}, selo fixo de 12 px ate 32)")


if __name__ == "__main__":
    main()
