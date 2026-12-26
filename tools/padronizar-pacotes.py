#!/usr/bin/env python3
"""Padroniza as fotos de pacotes em jogo/img/pacotes/ (v0.8.1).

Recorta a margem branca/clara ao redor do pacote (trim) sem esticar
nem deformar: detecta a caixa do conteúdo não-branco (pixel com canal
mínimo < 215 ou saturação > 30, linhas/colunas com > 1% de conteúdo)
e corta nela, com 1 px de respiro. Depois reduz para no máximo
805 px de altura (nunca amplia). A grade exibe todas numa caixa fixa
com object-fit: contain, então ficam do mesmo tamanho na tela.

Uso: python3 tools/padronizar-pacotes.py
"""
import os

import numpy as np
from PIL import Image

PASTA = os.path.join(os.path.dirname(__file__), '..', 'jogo', 'img', 'pacotes')
ALTURA_MAX = 805


def caixa_do_pacote(img):
    a = np.asarray(img).astype(int)
    mx, mn = a.max(2), a.min(2)
    mascara = (mn < 215) | ((mx - mn) > 30)
    colunas = np.where(mascara.mean(0) > 0.01)[0]
    linhas = np.where(mascara.mean(1) > 0.01)[0]
    x0 = max(0, colunas[0] - 1)
    x1 = min(img.width - 1, colunas[-1] + 1)
    y0 = max(0, linhas[0] - 1)
    y1 = min(img.height - 1, linhas[-1] + 1)
    return x0, y0, x1 + 1, y1 + 1


def main():
    for nome in sorted(os.listdir(PASTA)):
        if not nome.endswith('.jpg'):
            continue
        caminho = os.path.join(PASTA, nome)
        img = Image.open(caminho).convert('RGB')
        antes = img.size
        img = img.crop(caixa_do_pacote(img))
        if img.height > ALTURA_MAX:
            largura = round(img.width * ALTURA_MAX / img.height)
            img = img.resize((largura, ALTURA_MAX), Image.LANCZOS)
        img.save(caminho, quality=85)
        print(f'{nome}: {antes[0]}x{antes[1]} -> {img.width}x{img.height} '
              f'(proporção {img.width / img.height:.3f})')


if __name__ == '__main__':
    main()
