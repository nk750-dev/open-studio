// ============================================================
// marketing/src/index.jsx — Lista de vídeos (composições) do Remotion
// ============================================================
import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { Aurora, Bokeh, PorDoSol } from './demos.jsx';
import { Promo, DURACAO_PROMO } from './promo.jsx';
import { Fabrica, FabricaProva, DURACAO_FABRICA } from './fabrica.jsx';
import { Reel, DURACAO_REEL } from './reel.jsx';
import { Plataforma, DURACAO_PLATAFORMA } from './plataforma.jsx';

const Raiz = () => (
  <>
    <Composition id="FabricaProva" component={FabricaProva} durationInFrames={Math.floor(DURACAO_FABRICA / 10)} fps={30} width={1080} height={1920} />
    <Composition id="Fabrica" component={Fabrica} durationInFrames={DURACAO_FABRICA} fps={30} width={1080} height={1920} />
    <Composition id="Reel" component={Reel} durationInFrames={DURACAO_REEL} fps={30} width={1080} height={1920} />
    <Composition id="Plataforma" component={Plataforma} durationInFrames={DURACAO_PLATAFORMA} fps={30} width={1080} height={1920} />
    <Composition id="PlataformaWide" component={Plataforma} durationInFrames={DURACAO_PLATAFORMA} fps={30} width={1920} height={1080} />
    <Composition id="Promo" component={Promo} durationInFrames={DURACAO_PROMO} fps={30} width={1080} height={1920} />
    <Composition id="Aurora" component={Aurora} durationInFrames={180} fps={30} width={1920} height={1080} />
    <Composition id="Bokeh" component={Bokeh} durationInFrames={180} fps={30} width={1080} height={1920} />
    <Composition id="PorDoSol" component={PorDoSol} durationInFrames={210} fps={30} width={1080} height={1920} />
  </>
);
registerRoot(Raiz);
