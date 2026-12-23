// Painel do WhatsApp na Moldura (contrato `eltobPainel`, da barra Eltob). As ações são as mesmas do menu.
import {openLogsTerminal} from './bridge.js';
import {STATES, doctorChips, visibleContacts} from './logic.js';

const ESTADO = {off: ['Desligado', 'texto'], on: ['Ligado', 'folha'], convOn: ['Ligado', 'folha'], pending: ['Aguarde…', 'ouro'], starting: ['Ligando…', 'ouro'],
    disconnected: ['Sem conexão', 'ouro'], problem: ['Com falha', 'ouro'], error: ['Com erro', 'brasa']};
const MODO = {ok: 'folha', aviso: 'ouro', falha: 'brasa'};

export function painel(ind, p, ativo) {
    const roda = () => ind._service === 'active' || ind._service === 'activating';
    const estado = () => ESTADO[ind._state()] ?? [STATES[ind._state()]?.label ?? 'Desligado', 'texto'];
    const alterna = () => ind._toggleBridge().catch(logError);
    const chaves = () => {
        const a = p.alternador({icone: 'chat', nome: 'WhatsApp Bridge', aoClicar: alterna});
        const b = p.alternador({icone: 'bell', nome: 'Responder contatos', aoClicar: () => ind._toggleConversation().catch(logError)});
        return [p.grade(1, [a, b]), () => {
            a.poe({ligado: roda(), sub: ind._pending ? 'Aguarde…' : roda() ? `Serviço ativo, ${estado()[0].toLowerCase()}` : 'Serviço parado'});
            b.poe({ligado: !!ind._conv?.enabled, sub: 'Chave geral'});
        }];
    };
    const recado = () => {
        const l = p.paragrafo('');
        return [l, () => {
            l.text = ind._doctorMsg;
            l.visible = !!ind._doctorMsg;
        }];
    };
    const botoes = (barra, nomes) => p.seletor(nomes, null, id => {
        if (id === 'Verificar') {
            ind._refreshDoctor().catch(logError);
        } else if (id === 'Logs') {
            barra.fecha(true);
            if (!openLogsTerminal())
                ind._notifyError('Não foi possível abrir os logs', 'Nenhum terminal compatível foi encontrado.');
        } else if (id === 'Ajustes') {
            barra.fecha(true);
            ind._ext.openPreferences();
        }
    });
    const junta = (caixa, partes) => {
        const v = partes.filter(Boolean).map(x => (Array.isArray(x) ? x : [x]));
        v.forEach(([a]) => caixa.add_child(a));
        return () => v.forEach(([, f]) => f?.());
    };
    // enquanto o painel está aberto, a busca de estado é a mesma do menu
    const aberto = (barra, f) => {
        ind._onOpen(true);
        return {atualiza: f, fecha: () => ind._onOpen(false)};
    };

    return {
        larguras: [380, 400, 420],
        ativo,
        alterna,
        cor: () => estado()[1],
        resumido: () => ({ligado: roda(), sub: estado()[0]}),
        menu(caixa, barra) {
            const l = p.coluna('');
            let visto = null;
            return aberto(barra, junta(caixa, [chaves(), p.subtitulo('Contatos'), [l, () => {
                const cs = visibleContacts(ind._contacts, '', 4), chave = JSON.stringify(cs.map(c => [c.name, c.reply_mode]));
                if (chave === visto)
                    return;
                visto = chave;
                l.destroy_all_children();
                l.add_child(cs.length ? p.lista(cs.map(c => [c.name, '', {auto: 'automático', draft: 'rascunho', off: 'desligado'}[c.reply_mode] ?? c.reply_mode ?? ''])) : p.paragrafo('Nenhum contato atendido', 'em-vazio'));
            }], recado(), botoes(barra, ['Verificar', 'Logs', 'Ajustes'])]));
        },
        // a busca, a lista com os modos e o cadastro são os do próprio menu, trazidos para cá e devolvidos ao fechar
        tudo(caixa, barra) {
            const serv = p.coluna('');
            let visto = null;
            const volta = [ind._search, ind._list, ind._count, ind._addForm].map(a => p.empresta(a));
            const contatos = p.coluna('em-contatos', ind._search, ind._addForm, ind._list, ind._count);
            const mais = p.seletor(['Adicionar', 'Verificar', 'Logs', 'Ajustes'], null, id => {
                if (id === 'Adicionar')
                    ind._toggleAdd();
                else
                    acoes.botao(id).emit('clicked', 1);
            });
            const acoes = botoes(barra, ['Verificar', 'Logs', 'Ajustes']);
            const r = aberto(barra, junta(caixa, [chaves(), p.subtitulo('Serviços'), [serv, () => {
                const c = doctorChips(ind._doctor), chave = JSON.stringify(c);
                if (chave === visto)
                    return;
                visto = chave;
                serv.destroy_all_children();
                serv.add_child(p.avisos([['vigia', 'Vigia'], ['openbot', 'OpenBot'], ['rotina', 'Rotina']].map(([k, t]) => [MODO[c[k]] ?? 'apagado', t])));
            }], p.subtitulo('Contatos'), contatos, recado(), mais]));
            const fecha = r.fecha;
            r.fecha = () => {
                fecha();
                acoes.destroy();
                volta.reverse().forEach(f => f());
            };
            return r;
        },
    };
}
