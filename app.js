// Chaves de armazenamento no navegador
const STORAGE_MATERIAIS = 'almoxarifado_materiais_v1';
const STORAGE_MOVIMENTACOES = 'almoxarifado_movimentacoes_v1';
const STORAGE_FUNCIONARIOS = 'almoxarifado_funcionarios_v1';
const STORAGE_CAUTELAS = 'almoxarifado_cautelas_v1';
const STORAGE_SESSAO = 'almoxarifado_sessao_v1';

const FUNCIONARIO_PADRAO = {
  matricula: 'MAT001',
  senha: '1234',
  nome: 'Administrador Simulado',
  cargo: 'ADMIN'
};

// Estado com compatibilidade retroativa para dados antigos
let materiais = (JSON.parse(localStorage.getItem(STORAGE_MATERIAIS)) || []).map(m => ({
  ...m,
  saldo: Number(m.saldo) || 0,
  minimo: Number(m.minimo) || 0,
  custoMedio: Number(m.custoMedio) || 0,
  lote: m.lote || '',
  validade: m.validade || '',
  retornavel: Boolean(m.retornavel)
}));

let movimentacoes = JSON.parse(localStorage.getItem(STORAGE_MOVIMENTACOES)) || [];
let cautelas = JSON.parse(localStorage.getItem(STORAGE_CAUTELAS)) || [];
let funcionarios = JSON.parse(localStorage.getItem(STORAGE_FUNCIONARIOS));
let usuarioLogado = JSON.parse(localStorage.getItem(STORAGE_SESSAO)) || null;

if (!Array.isArray(funcionarios) || funcionarios.length === 0) {
  funcionarios = [FUNCIONARIO_PADRAO];
  localStorage.setItem(STORAGE_FUNCIONARIOS, JSON.stringify(funcionarios));
}

// Referências do DOM
const loginScreen = document.getElementById('login-screen');
const appScreen = document.getElementById('app-screen');
const formLogin = document.getElementById('form-login');
const formNovoFuncLogin = document.getElementById('form-novo-funcionario-login');
const usuarioLogadoInfo = document.getElementById('usuario-logado-info');
const btnSair = document.getElementById('btn-sair');

const adminFuncSection = document.getElementById('admin-funcionarios-section');
const formNovoFuncAdmin = document.getElementById('form-novo-funcionario-admin');
const tabelaFuncionarios = document.getElementById('tabela-funcionarios');

const formMaterial = document.getElementById('form-material');
const formMovimentacao = document.getElementById('form-movimentacao');
const selectMaterial = document.getElementById('mov-material');
const selectTipoMov = document.getElementById('mov-tipo');
const camposEntradaExtra = document.getElementById('campos-entrada-extra');
const labelOrigemDestino = document.getElementById('label-origem-destino');
const inputOrigemDestino = document.getElementById('mov-origem-destino');
const labelResponsavel = document.getElementById('label-responsavel');
const inputResponsavel = document.getElementById('mov-responsavel');

const tabelaEstoque = document.getElementById('tabela-estoque');
const tabelaCautelas = document.getElementById('tabela-cautelas');
const tabelaMovimentacoes = document.getElementById('tabela-movimentacoes');
const buscaEstoque = document.getElementById('busca-estoque');
const filtroStatusEstoque = document.getElementById('filtro-status-estoque');
const filtroCautela = document.getElementById('filtro-cautela');
const filtroTipoMov = document.getElementById('filtro-tipo-mov');
const buscaMov = document.getElementById('busca-mov');

const modalEditar = document.getElementById('modal-editar');
const formEditarMaterial = document.getElementById('form-editar-material');
const btnCancelarEdicao = document.getElementById('btn-cancelar-edicao');

const btnAbrirInventario = document.getElementById('btn-abrir-inventario');
const modalInventario = document.getElementById('modal-inventario');
const formInventario = document.getElementById('form-inventario');
const selectInvMaterial = document.getElementById('inv-material');
const inputInvSaldoSistema = document.getElementById('inv-saldo-sistema');
const inputInvContagemFisica = document.getElementById('inv-contagem-fisica');
const btnCancelarInventario = document.getElementById('btn-cancelar-inventario');

const modalComprovante = document.getElementById('modal-comprovante');
const conteudoComprovante = document.getElementById('conteudo-comprovante');
const btnFecharComprovante = document.getElementById('btn-fechar-comprovante');
const btnImprimirComprovante = document.getElementById('btn-imprimir-comprovante');

const btnExcelCompleto = document.getElementById('btn-excel-completo');
const btnExportar = document.getElementById('btn-exportar');
const inputImportar = document.getElementById('input-importar');
const toast = document.getElementById('toast');

function isAdmin() {
  return usuarioLogado && usuarioLogado.cargo === 'ADMIN';
}

function formatarMoeda(valor) {
  return (Number(valor) || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

function formatarDataValidade(dataIso) {
  if (!dataIso) return '-';
  const partes = dataIso.split('-');
  if (partes.length !== 3) return dataIso;
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function avaliarValidade(dataIso) {
  if (!dataIso) return { status: 'OK', texto: '' };
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const validade = new Date(`${dataIso}T00:00:00`);
  if (isNaN(validade.getTime())) return { status: 'OK', texto: '' };

  const diffDias = Math.ceil((validade - hoje) / (1000 * 60 * 60 * 24));
  if (diffDias < 0) {
    return { status: 'VENCIDO', texto: `Vencido (${formatarDataValidade(dataIso)})` };
  }
  if (diffDias <= 30) {
    return { status: 'PROXIMO', texto: `Vence em ${diffDias}d (${formatarDataValidade(dataIso)})` };
  }
  return { status: 'OK', texto: formatarDataValidade(dataIso) };
}

function salvarDados() {
  localStorage.setItem(STORAGE_MATERIAIS, JSON.stringify(materiais));
  localStorage.setItem(STORAGE_MOVIMENTACOES, JSON.stringify(movimentacoes));
  localStorage.setItem(STORAGE_CAUTELAS, JSON.stringify(cautelas));
  localStorage.setItem(STORAGE_FUNCIONARIOS, JSON.stringify(funcionarios));
}

function mostrarMensagem(texto, isError = false) {
  toast.textContent = texto;
  toast.className = isError ? 'toast show error' : 'toast show';
  setTimeout(() => {
    toast.className = 'toast';
  }, 3200);
}

function escaparHTML(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

function atualizarCamposMovimentacao() {
  const isEntrada = selectTipoMov.value === 'ENTRADA';
  camposEntradaExtra.classList.toggle('hidden', !isEntrada);

  if (isEntrada) {
    labelOrigemDestino.textContent = 'Fornecedor / Origem *';
    inputOrigemDestino.placeholder = 'Ex: Distribuidora Central / Compra';
    labelResponsavel.textContent = 'Conferente / Entregador *';
    inputResponsavel.placeholder = 'Quem conferiu ou entregou';
  } else {
    labelOrigemDestino.textContent = 'Destinatário / Setor *';
    inputOrigemDestino.placeholder = 'Ex: Manutenção Elétrica / Obra 02';
    labelResponsavel.textContent = 'Solicitante / Recebedor *';
    inputResponsavel.placeholder = 'Quem retirou o material';
  }
}

selectTipoMov.addEventListener('change', atualizarCamposMovimentacao);

// Funcionários e Login
function criarFuncionario(matriculaRaw, senha, nomeRaw, cargo) {
  const matricula = matriculaRaw.trim().toUpperCase();
  const nome = nomeRaw.trim();

  if (!matricula || !nome || senha.length < 4) {
    mostrarMensagem('Preencha todos os campos (senha com mínimo de 4 caracteres).', true);
    return false;
  }

  const jaExiste = funcionarios.some(f => f.matricula.toUpperCase() === matricula);
  if (jaExiste) {
    mostrarMensagem(`A matrícula "${matricula}" já está cadastrada.`, true);
    return false;
  }

  funcionarios.push({ matricula, senha, nome, cargo });
  salvarDados();
  renderizarFuncionarios();
  mostrarMensagem(`Funcionário ${nome} (${matricula}) cadastrado!`);
  return true;
}

function sincronizarTelaAutenticacao() {
  if (usuarioLogado) {
    loginScreen.classList.add('hidden');
    appScreen.classList.remove('hidden');
    usuarioLogadoInfo.textContent = `Operador: ${usuarioLogado.nome} (Matrícula: ${usuarioLogado.matricula} | Perfil: ${usuarioLogado.cargo})`;

    if (isAdmin()) {
      adminFuncSection.classList.remove('hidden');
    } else {
      adminFuncSection.classList.add('hidden');
    }

    atualizarCamposMovimentacao();
    atualizarInterface();
  } else {
    appScreen.classList.add('hidden');
    loginScreen.classList.remove('hidden');
  }
}

formLogin.addEventListener('submit', (e) => {
  e.preventDefault();
  const matricula = document.getElementById('login-matricula').value.trim().toUpperCase();
  const senha = document.getElementById('login-senha').value;

  const encontrado = funcionarios.find(
    f => f.matricula.toUpperCase() === matricula && f.senha === senha
  );

  if (!encontrado) {
    mostrarMensagem('Matrícula ou senha inválida.', true);
    return;
  }

  usuarioLogado = {
    matricula: encontrado.matricula,
    nome: encontrado.nome,
    cargo: encontrado.cargo
  };
  localStorage.setItem(STORAGE_SESSAO, JSON.stringify(usuarioLogado));
  formLogin.reset();
  sincronizarTelaAutenticacao();
  mostrarMensagem(`Bem-vindo, ${encontrado.nome}!`);
});

formNovoFuncLogin.addEventListener('submit', (e) => {
  e.preventDefault();
  const ok = criarFuncionario(
    document.getElementById('func-login-matricula').value,
    document.getElementById('func-login-senha').value,
    document.getElementById('func-login-nome').value,
    document.getElementById('func-login-cargo').value
  );
  if (ok) formNovoFuncLogin.reset();
});

formNovoFuncAdmin.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!isAdmin()) {
    mostrarMensagem('Apenas administradores podem cadastrar funcionários.', true);
    return;
  }
  const ok = criarFuncionario(
    document.getElementById('func-admin-matricula').value,
    document.getElementById('func-admin-senha').value,
    document.getElementById('func-admin-nome').value,
    document.getElementById('func-admin-cargo').value
  );
  if (ok) formNovoFuncAdmin.reset();
});

function renderizarFuncionarios() {
  if (!isAdmin()) return;
  tabelaFuncionarios.innerHTML = funcionarios.map(func => `
    <tr>
      <td><strong>${escaparHTML(func.matricula)}</strong></td>
      <td>${escaparHTML(func.nome)}</td>
      <td><span class="badge ${func.cargo === 'ADMIN' ? 'badge-entrada' : 'badge-ok'}">${escaparHTML(func.cargo)}</span></td>
    </tr>
  `).join('');
}

btnSair.addEventListener('click', () => {
  usuarioLogado = null;
  localStorage.removeItem(STORAGE_SESSAO);
  fecharModalEdicao();
  fecharModalInventario();
  fecharModalComprovante();
  sincronizarTelaAutenticacao();
  mostrarMensagem('Sessão encerrada.');
});

// KPIs e Selects
function atualizarKPIs() {
  const totalItens = materiais.length;
  const totalUnidades = materiais.reduce((acc, item) => acc + item.saldo, 0);
  const valorTotalEstoque = materiais.reduce((acc, item) => acc + (item.saldo * (item.custoMedio || 0)), 0);
  const criticosOuVencidos = materiais.filter(item => {
    const val = avaliarValidade(item.validade);
    return item.saldo <= item.minimo || val.status === 'VENCIDO' || val.status === 'PROXIMO';
  }).length;

  document.getElementById('kpi-total-itens').textContent = totalItens;
  document.getElementById('kpi-total-unidades').textContent = totalUnidades;
  document.getElementById('kpi-criticos').textContent = criticosOuVencidos;
  document.getElementById('kpi-valor-estoque').textContent = formatarMoeda(valorTotalEstoque);
}

function preencherSelectComMateriais(selectEl) {
  const valorAtual = selectEl.value;
  selectEl.innerHTML = '<option value="">Selecione um material...</option>';

  const ordenados = [...materiais].sort((a, b) => a.nome.localeCompare(b.nome));
  ordenados.forEach(mat => {
    const option = document.createElement('option');
    option.value = mat.id;
    option.textContent = `${mat.codigo} - ${mat.nome} (Saldo: ${mat.saldo} ${mat.unidade})`;
    selectEl.appendChild(option);
  });

  if (valorAtual) {
    selectEl.value = valorAtual;
  }
}

function atualizarSelectMateriais() {
  preencherSelectComMateriais(selectMaterial);
  preencherSelectComMateriais(selectInvMaterial);
}

// Renderização de Estoque
function renderizarEstoque() {
  const termo = buscaEstoque.value.trim().toLowerCase();
  const statusFiltro = filtroStatusEstoque.value;

  const filtrados = materiais.filter(mat => {
    const bateBusca =
      mat.codigo.toLowerCase().includes(termo) ||
      mat.nome.toLowerCase().includes(termo) ||
      (mat.local && mat.local.toLowerCase().includes(termo)) ||
      (mat.lote && mat.lote.toLowerCase().includes(termo));

    const val = avaliarValidade(mat.validade);
    let bateStatus = true;

    if (statusFiltro === 'CRITICO') {
      bateStatus = mat.saldo <= mat.minimo;
    } else if (statusFiltro === 'ZERADO') {
      bateStatus = mat.saldo === 0;
    } else if (statusFiltro === 'VENCIMENTO') {
      bateStatus = val.status === 'VENCIDO' || val.status === 'PROXIMO';
    } else if (statusFiltro === 'RETORNavel') {
      bateStatus = Boolean(mat.retornavel);
    }

    return bateBusca && bateStatus;
  });

  if (filtrados.length === 0) {
    tabelaEstoque.innerHTML = '<tr><td colspan="9" class="empty-msg">Nenhum material encontrado para o filtro selecionado.</td></tr>';
    return;
  }

  const podeExcluir = isAdmin();

  tabelaEstoque.innerHTML = filtrados.map(mat => {
    const val = avaliarValidade(mat.validade);
    let statusBadge = '<span class="badge badge-ok">Normal</span>';
    if (mat.saldo === 0) {
      statusBadge = '<span class="badge badge-zerado">Zerado</span>';
    } else if (mat.saldo <= mat.minimo) {
      statusBadge = '<span class="badge badge-baixo">Repor Estoque</span>';
    }

    if (val.status === 'VENCIDO') {
      statusBadge += ' <span class="badge badge-vencido">Vencido</span>';
    } else if (val.status === 'PROXIMO') {
      statusBadge += ' <span class="badge badge-alerta-venc">Vence em breve</span>';
    }

    const badgeFerramenta = mat.retornavel
      ? '<span class="badge badge-retornavel">Retornável</span>'
      : '';

    const loteValTexto = [
      mat.lote ? `Lote: ${mat.lote}` : '',
      mat.validade ? `Val: ${formatarDataValidade(mat.validade)}` : ''
    ].filter(Boolean).join(' • ') || '-';

    const valorItem = mat.saldo * (mat.custoMedio || 0);

    const botaoExcluir = podeExcluir
      ? `<button type="button" class="btn btn-danger-sm" onclick="excluirMaterial('${mat.id}')">Excluir</button>`
      : `<span class="permissao-restrita">Exclusão: ADMIN</span>`;

    return `
      <tr>
        <td><strong>${escaparHTML(mat.codigo)}</strong></td>
        <td>${escaparHTML(mat.nome)}${badgeFerramenta}</td>
        <td>${escaparHTML(mat.local || '-')}</td>
        <td>${escaparHTML(loteValTexto)}</td>
        <td>${formatarMoeda(mat.custoMedio)}</td>
        <td><strong>${mat.saldo} ${escaparHTML(mat.unidade)}</strong></td>
        <td><strong>${formatarMoeda(valorItem)}</strong></td>
        <td>${statusBadge}</td>
        <td>
          <div class="acoes-cell">
            <button type="button" class="btn btn-edit-sm" onclick="abrirModalEdicao('${mat.id}')">Editar</button>
            ${botaoExcluir}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// Renderização de Cautelas
function renderizarCautelas() {
  const filtro = filtroCautela.value;
  const filtradas = cautelas.filter(c => {
    if (filtro === 'ABERTO') return c.status === 'EMPRESTADO';
    if (filtro === 'DEVOLVIDO') return c.status === 'DEVOLVIDO';
    return true;
  });

  if (filtradas.length === 0) {
    tabelaCautelas.innerHTML = '<tr><td colspan="9" class="empty-msg">Nenhuma cautela encontrada para este filtro.</td></tr>';
    return;
  }

  tabelaCautelas.innerHTML = filtradas.map(c => {
    const badge = c.status === 'EMPRESTADO'
      ? '<span class="badge badge-baixo">Emprestado</span>'
      : '<span class="badge badge-ok">Devolvido</span>';

    const acaoDevolucao = c.status === 'EMPRESTADO'
      ? `<button type="button" class="btn btn-edit-sm" onclick="registrarDevolucaoCautela('${c.id}')">Devolver</button>`
      : '-';

    return `
      <tr>
        <td>${escaparHTML(c.dataRetirada)}</td>
        <td><strong>${escaparHTML(c.codigo)}</strong></td>
        <td>${escaparHTML(c.nomeMaterial)}</td>
        <td><strong>${c.quantidade} ${escaparHTML(c.unidade)}</strong></td>
        <td>${escaparHTML(c.responsavel)} (${escaparHTML(c.setor)})</td>
        <td>${escaparHTML(c.documento)}</td>
        <td>${badge}</td>
        <td>${escaparHTML(c.dataDevolucao || '-')}</td>
        <td>${acaoDevolucao}</td>
      </tr>
    `;
  }).join('');
}

window.registrarDevolucaoCautela = function(cautelaId) {
  const cautela = cautelas.find(c => c.id === cautelaId);
  if (!cautela || cautela.status !== 'EMPRESTADO') return;

  const material = materiais.find(m => m.id === cautela.materialId);
  if (!material) {
    mostrarMensagem('Material não encontrado.', true);
    return;
  }

  if (!confirm(`Confirmar devolução de ${cautela.quantidade} ${cautela.unidade} de "${cautela.nomeMaterial}"?`)) {
    return;
  }

  cautela.status = 'DEVOLVIDO';
  cautela.dataDevolucao = formatarDataHoraAtual();
  material.saldo += cautela.quantidade;

  movimentacoes.unshift({
    id: Date.now().toString(),
    dataHora: cautela.dataDevolucao,
    tipo: 'ENTRADA',
    materialId: material.id,
    codigo: material.codigo,
    nomeMaterial: material.nome,
    unidade: material.unidade,
    quantidade: cautela.quantidade,
    valorUnitario: material.custoMedio || 0,
    lote: material.lote || '',
    validade: material.validade || '',
    origemDestino: `Devolução: ${cautela.setor}`,
    responsavel: cautela.responsavel,
    documento: `DEV-${cautela.documento}`,
    registradoPor: usuarioLogado ? `${usuarioLogado.nome} (${usuarioLogado.matricula})` : 'Sistema',
    obs: 'Devolução de ferramenta / cautela'
  });

  salvarDados();
  atualizarInterface();
  mostrarMensagem('Devolução registrada e saldo atualizado!');
};

// Renderização de Movimentações
function renderizarMovimentacoes() {
  const filtro = filtroTipoMov.value;
  const termo = buscaMov.value.trim().toLowerCase();

  const filtradas = movimentacoes.filter(mov => {
    const bateTipo = filtro === 'TODOS' ? true : mov.tipo === filtro;
    const bateTexto =
      !termo ||
      mov.codigo.toLowerCase().includes(termo) ||
      mov.nomeMaterial.toLowerCase().includes(termo) ||
      (mov.origemDestino && mov.origemDestino.toLowerCase().includes(termo)) ||
      (mov.lote && mov.lote.toLowerCase().includes(termo)) ||
      mov.responsavel.toLowerCase().includes(termo) ||
      mov.documento.toLowerCase().includes(termo);

    return bateTipo && bateTexto;
  });

  if (filtradas.length === 0) {
    tabelaMovimentacoes.innerHTML = '<tr><td colspan="13" class="empty-msg">Nenhuma movimentação encontrada.</td></tr>';
    return;
  }

  const podeEstornar = isAdmin();

  tabelaMovimentacoes.innerHTML = filtradas.map(mov => {
    let tipoBadge = '<span class="badge badge-saida">SAÍDA (-)</span>';
    if (mov.tipo === 'ENTRADA') {
      tipoBadge = '<span class="badge badge-entrada">ENTRADA (+)</span>';
    } else if (mov.tipo === 'AJUSTE_INVENTARIO') {
      tipoBadge = '<span class="badge badge-baixo">AJUSTE INV.</span>';
    }

    const loteVal = [
      mov.lote ? `Lote: ${mov.lote}` : '',
      mov.validade ? `Val: ${formatarDataValidade(mov.validade)}` : ''
    ].filter(Boolean).join(' • ') || '-';

    const podeEstornarLinha = podeEstornar && !mov.estornada && !mov.ehEstorno;
    const botaoEstornar = podeEstornarLinha
      ? `<button type="button" class="btn btn-danger-sm" onclick="estornarMovimentacao('${mov.id}')">Estornar</button>`
      : (mov.estornada ? `<span class="permissao-restrita">Estornada</span>` : '');

    return `
      <tr>
        <td>${escaparHTML(mov.dataHora)}</td>
        <td>${tipoBadge}</td>
        <td><strong>${escaparHTML(mov.codigo)}</strong></td>
        <td>${escaparHTML(mov.nomeMaterial)}</td>
        <td><strong>${mov.quantidade} ${escaparHTML(mov.unidade)}</strong></td>
        <td>${formatarMoeda(mov.valorUnitario)}</td>
        <td>${escaparHTML(loteVal)}</td>
        <td>${escaparHTML(mov.origemDestino || '-')}</td>
        <td>${escaparHTML(mov.responsavel)}</td>
        <td>${escaparHTML(mov.documento)}</td>
        <td>${escaparHTML(mov.registradoPor || '-')}</td>
        <td>${escaparHTML(mov.obs || '-')}</td>
        <td>
          <div class="acoes-cell">
            <button type="button" class="btn btn-edit-sm" onclick="abrirComprovante('${mov.id}')">Recibo</button>
            ${botaoEstornar}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function atualizarInterface() {
  atualizarKPIs();
  atualizarSelectMateriais();
  renderizarEstoque();
  renderizarCautelas();
  renderizarMovimentacoes();
  renderizarFuncionarios();
}

// Cadastro de Material
formMaterial.addEventListener('submit', (e) => {
  e.preventDefault();

  const codigo = document.getElementById('mat-codigo').value.trim().toUpperCase();
  const unidade = document.getElementById('mat-unidade').value;
  const nome = document.getElementById('mat-nome').value.trim();
  const minimo = parseInt(document.getElementById('mat-minimo').value, 10);
  const local = document.getElementById('mat-local').value.trim();
  const retornavel = document.getElementById('mat-retornavel').checked;

  if (!codigo || !nome || isNaN(minimo) || minimo < 0) {
    mostrarMensagem('Preencha os campos obrigatórios corretamente.', true);
    return;
  }

  if (materiais.some(m => m.codigo === codigo)) {
    mostrarMensagem(`O código "${codigo}" já está cadastrado.`, true);
    return;
  }

  materiais.push({
    id: Date.now().toString(),
    codigo,
    nome,
    unidade,
    minimo,
    local,
    saldo: 0,
    custoMedio: 0,
    lote: '',
    validade: '',
    retornavel
  });

  salvarDados();
  atualizarInterface();
  formMaterial.reset();
  document.getElementById('mat-minimo').value = 5;
  mostrarMensagem(`Material ${codigo} cadastrado com sucesso!`);
});

// Edição de Material
window.abrirModalEdicao = function(id) {
  const material = materiais.find(m => m.id === id);
  if (!material) return;

  document.getElementById('edit-id').value = material.id;
  document.getElementById('edit-codigo').value = material.codigo;
  document.getElementById('edit-unidade').value = material.unidade;
  document.getElementById('edit-nome').value = material.nome;
  document.getElementById('edit-minimo').value = material.minimo;
  document.getElementById('edit-local').value = material.local || '';
  document.getElementById('edit-lote').value = material.lote || '';
  document.getElementById('edit-validade').value = material.validade || '';
  document.getElementById('edit-retornavel').checked = Boolean(material.retornavel);

  modalEditar.classList.remove('hidden');
};

function fecharModalEdicao() {
  modalEditar.classList.add('hidden');
  formEditarMaterial.reset();
}

btnCancelarEdicao.addEventListener('click', fecharModalEdicao);
modalEditar.addEventListener('click', (e) => {
  if (e.target === modalEditar) fecharModalEdicao();
});

formEditarMaterial.addEventListener('submit', (e) => {
  e.preventDefault();

  const id = document.getElementById('edit-id').value;
  const nome = document.getElementById('edit-nome').value.trim();
  const unidade = document.getElementById('edit-unidade').value;
  const minimo = parseInt(document.getElementById('edit-minimo').value, 10);
  const local = document.getElementById('edit-local').value.trim();
  const lote = document.getElementById('edit-lote').value.trim();
  const validade = document.getElementById('edit-validade').value;
  const retornavel = document.getElementById('edit-retornavel').checked;

  if (!nome || isNaN(minimo) || minimo < 0) {
    mostrarMensagem('Informe uma descrição válida e estoque mínimo maior ou igual a 0.', true);
    return;
  }

  const material = materiais.find(m => m.id === id);
  if (!material) return;

  material.nome = nome;
  material.unidade = unidade;
  material.minimo = minimo;
  material.local = local;
  material.lote = lote;
  material.validade = validade;
  material.retornavel = retornavel;

  salvarDados();
  atualizarInterface();
  fecharModalEdicao();
  mostrarMensagem(`Material ${material.codigo} atualizado!`);
});

function formatarDataHoraAtual() {
  const agora = new Date();
  return agora.toLocaleDateString('pt-BR') + ' ' + agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// Registro de Movimentação (Entrada, Saída, Custo Médio, Lote/Validade e Cautela)
formMovimentacao.addEventListener('submit', (e) => {
  e.preventDefault();

  if (!usuarioLogado) {
    mostrarMensagem('Faça login antes de movimentar o estoque.', true);
    return;
  }

  const materialId = selectMaterial.value;
  const tipo = selectTipoMov.value;
  const quantidade = parseInt(document.getElementById('mov-quantidade').value, 10);
  const valorUnitRaw = parseFloat(document.getElementById('mov-valor-unit').value);
  const lote = document.getElementById('mov-lote').value.trim();
  const validade = document.getElementById('mov-validade').value;
  const origemDestino = inputOrigemDestino.value.trim();
  const responsavel = inputResponsavel.value.trim();
  const documento = document.getElementById('mov-documento').value.trim();
  const obs = document.getElementById('mov-obs').value.trim();

  if (!materialId || isNaN(quantidade) || quantidade <= 0 || !origemDestino || !responsavel || !documento) {
    mostrarMensagem('Preencha todos os campos obrigatórios da movimentação.', true);
    return;
  }

  const material = materiais.find(m => m.id === materialId);
  if (!material) return;

  if (tipo === 'SAIDA' && quantidade > material.saldo) {
    mostrarMensagem(`Saldo insuficiente! Disponível: ${material.saldo} ${material.unidade}.`, true);
    return;
  }

  let valorUnitarioMov = material.custoMedio || 0;

  if (tipo === 'ENTRADA') {
    const custoEntrada = !isNaN(valorUnitRaw) && valorUnitRaw >= 0 ? valorUnitRaw : (material.custoMedio || 0);
    valorUnitarioMov = custoEntrada;

    const novoSaldo = material.saldo + quantidade;
    const valorAnterior = material.saldo * (material.custoMedio || 0);
    const valorNovo = quantidade * custoEntrada;
    material.custoMedio = novoSaldo > 0 ? (valorAnterior + valorNovo) / novoSaldo : custoEntrada;
    material.saldo = novoSaldo;

    if (lote) material.lote = lote;
    if (validade) material.validade = validade;
  } else {
    material.saldo -= quantidade;

    if (material.retornavel) {
      cautelas.unshift({
        id: Date.now().toString(),
        dataRetirada: formatarDataHoraAtual(),
        materialId: material.id,
        codigo: material.codigo,
        nomeMaterial: material.nome,
        unidade: material.unidade,
        quantidade,
        responsavel,
        setor: origemDestino,
        documento,
        status: 'EMPRESTADO',
        dataDevolucao: ''
      });
    }
  }

  const novaMovimentacao = {
    id: Date.now().toString(),
    dataHora: formatarDataHoraAtual(),
    tipo,
    materialId: material.id,
    codigo: material.codigo,
    nomeMaterial: material.nome,
    unidade: material.unidade,
    quantidade,
    valorUnitario: valorUnitarioMov,
    lote: tipo === 'ENTRADA' ? (lote || material.lote || '') : (material.lote || ''),
    validade: tipo === 'ENTRADA' ? (validade || material.validade || '') : (material.validade || ''),
    origemDestino,
    responsavel,
    documento,
    registradoPor: `${usuarioLogado.nome} (${usuarioLogado.matricula})`,
    obs
  };

  movimentacoes.unshift(novaMovimentacao);
  salvarDados();
  atualizarInterface();
  formMovimentacao.reset();
  atualizarCamposMovimentacao();
  mostrarMensagem(`${tipo === 'ENTRADA' ? 'Entrada' : 'Saída'} registrada com sucesso!`);
});

// Inventário Físico / Contagem Cíclica
btnAbrirInventario.addEventListener('click', () => {
  if (!isAdmin()) {
    mostrarMensagem('Apenas administradores podem lançar ajustes de inventário.', true);
    return;
  }
  preencherSelectComMateriais(selectInvMaterial);
  inputInvSaldoSistema.value = '';
  inputInvContagemFisica.value = '';
  modalInventario.classList.remove('hidden');
});

selectInvMaterial.addEventListener('change', () => {
  const mat = materiais.find(m => m.id === selectInvMaterial.value);
  inputInvSaldoSistema.value = mat ? `${mat.saldo} ${mat.unidade}` : '';
});

function fecharModalInventario() {
  modalInventario.classList.add('hidden');
  formInventario.reset();
}

btnCancelarInventario.addEventListener('click', fecharModalInventario);
modalInventario.addEventListener('click', (e) => {
  if (e.target === modalInventario) fecharModalInventario();
});

formInventario.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!isAdmin()) {
    mostrarMensagem('Apenas administradores podem confirmar ajustes de inventário.', true);
    return;
  }

  const mat = materiais.find(m => m.id === selectInvMaterial.value);
  const contagem = parseInt(inputInvContagemFisica.value, 10);
  const justificativa = document.getElementById('inv-justificativa').value.trim();

  if (!mat || isNaN(contagem) || contagem < 0 || !justificativa) {
    mostrarMensagem('Preencha todos os campos do inventário.', true);
    return;
  }

  const diferenca = contagem - mat.saldo;
  if (diferenca === 0) {
    mostrarMensagem('Contagem igual ao saldo atual. Nenhum ajuste necessário.');
    fecharModalInventario();
    return;
  }

  mat.saldo = contagem;

  movimentacoes.unshift({
    id: Date.now().toString(),
    dataHora: formatarDataHoraAtual(),
    tipo: 'AJUSTE_INVENTARIO',
    materialId: mat.id,
    codigo: mat.codigo,
    nomeMaterial: mat.nome,
    unidade: mat.unidade,
    quantidade: Math.abs(diferenca),
    valorUnitario: mat.custoMedio || 0,
    lote: mat.lote || '',
    validade: mat.validade || '',
    origemDestino: diferenca > 0 ? 'Sobra de Inventário' : 'Falta de Inventário',
    responsavel: usuarioLogado.nome,
    documento: `INV-${new Date().toISOString().slice(0, 10)}`,
    registradoPor: `${usuarioLogado.nome} (${usuarioLogado.matricula})`,
    obs: `${diferenca > 0 ? '+' : '-'}${Math.abs(diferenca)} ${mat.unidade} • ${justificativa}`
  });

  salvarDados();
  atualizarInterface();
  fecharModalInventario();
  mostrarMensagem('Ajuste de inventário registrado!');
});

// Estorno auditável
window.estornarMovimentacao = function(movId) {
  if (!isAdmin()) {
    mostrarMensagem('Apenas administradores podem estornar movimentações.', true);
    return;
  }

  const mov = movimentacoes.find(m => m.id === movId);
  if (!mov || mov.estornada || mov.ehEstorno) return;

  const material = materiais.find(m => m.id === mov.materialId);
  if (!material) {
    mostrarMensagem('Material vinculado não existe mais no cadastro.', true);
    return;
  }

  if (mov.tipo === 'ENTRADA' && material.saldo < mov.quantidade) {
    mostrarMensagem(`Não é possível estornar: saldo atual (${material.saldo} ${material.unidade}) menor que a entrada.`, true);
    return;
  }

  if (!confirm(`Confirmar estorno de ${mov.quantidade} ${mov.unidade} de "${mov.nomeMaterial}" (Doc: ${mov.documento})?`)) {
    return;
  }

  const tipoInverso = mov.tipo === 'ENTRADA' ? 'SAIDA' : 'ENTRADA';
  if (tipoInverso === 'ENTRADA') {
    material.saldo += mov.quantidade;
  } else {
    material.saldo = Math.max(0, material.saldo - mov.quantidade);
  }

  mov.estornada = true;

  movimentacoes.unshift({
    id: (Date.now() + 1).toString(),
    dataHora: formatarDataHoraAtual(),
    tipo: tipoInverso,
    materialId: material.id,
    codigo: material.codigo,
    nomeMaterial: material.nome,
    unidade: material.unidade,
    quantidade: mov.quantidade,
    valorUnitario: mov.valorUnitario || material.custoMedio || 0,
    lote: mov.lote || '',
    validade: mov.validade || '',
    origemDestino: mov.origemDestino || '-',
    responsavel: mov.responsavel,
    documento: `EST-${mov.documento}`,
    registradoPor: `${usuarioLogado.nome} (${usuarioLogado.matricula})`,
    obs: `[ESTORNO] Ref. lançamento de ${mov.dataHora}`,
    ehEstorno: true
  });

  salvarDados();
  atualizarInterface();
  mostrarMensagem('Movimentação estornada e saldo ajustado!');
};

// Recibo / Guia imprimível
window.abrirComprovante = function(movId) {
  const mov = movimentacoes.find(m => m.id === movId);
  if (!mov) return;

  const materialAtual = materiais.find(m => m.id === mov.materialId);
  const localFisico = materialAtual && materialAtual.local ? materialAtual.local : 'Não informado';
  const protocolo = `ALM-${mov.id.slice(-6)}`;

  const isEntrada = mov.tipo === 'ENTRADA';
  const tituloGuia = isEntrada ? 'Guia de Entrada de Material' : 'Guia de Retirada / Movimentação';
  const badgeClass = isEntrada ? 'recibo-tag-entrada' : 'recibo-tag-saida';
  const badgeTexto = mov.tipo;
  const badgeEstorno = mov.estornada
    ? '<span class="recibo-tag recibo-tag-estorno">ESTORNADA</span>'
    : (mov.ehEstorno ? '<span class="recibo-tag recibo-tag-estorno">ESTORNO</span>' : '');

  const loteVal = [
    mov.lote ? `Lote: ${mov.lote}` : '',
    mov.validade ? `Validade: ${formatarDataValidade(mov.validade)}` : ''
  ].filter(Boolean).join(' • ') || 'Não informado';

  const valorTotalGuia = (mov.quantidade || 0) * (mov.valorUnitario || 0);

  conteudoComprovante.innerHTML = `
    <div class="recibo-documento">
      <div class="recibo-topo">
        <div>
          <h3>${tituloGuia}</h3>
          <small>Controle de Almoxarifado • Protocolo #${escaparHTML(protocolo)}</small>
        </div>
        <div class="recibo-protocolo">
          <span class="recibo-tag ${badgeClass}">${escaparHTML(badgeTexto)}</span>
          ${badgeEstorno}
        </div>
      </div>

      <div class="recibo-corpo">
        <div class="recibo-grid">
          <div class="recibo-campo">
            <span>Data e Hora</span>
            <strong>${escaparHTML(mov.dataHora)}</strong>
          </div>
          <div class="recibo-campo">
            <span>Documento (NF / Req)</span>
            <strong>${escaparHTML(mov.documento)}</strong>
          </div>

          <div class="recibo-campo full">
            <span>Material</span>
            <strong>${escaparHTML(mov.codigo)} — ${escaparHTML(mov.nomeMaterial)}</strong>
          </div>

          <div class="recibo-campo recibo-destaque-qtd">
            <span>Quantidade</span>
            <strong>${mov.quantidade} ${escaparHTML(mov.unidade)}</strong>
          </div>
          <div class="recibo-campo">
            <span>Valor Estimado (Unit. ${formatarMoeda(mov.valorUnitario)})</span>
            <strong>${formatarMoeda(valorTotalGuia)}</strong>
          </div>

          <div class="recibo-campo">
            <span>Lote / Validade</span>
            <strong>${escaparHTML(loteVal)}</strong>
          </div>
          <div class="recibo-campo">
            <span>Localização</span>
            <strong>${escaparHTML(localFisico)}</strong>
          </div>

          <div class="recibo-campo">
            <span>Origem / Destino</span>
            <strong>${escaparHTML(mov.origemDestino || '-')}</strong>
          </div>
          <div class="recibo-campo">
            <span>Responsável</span>
            <strong>${escaparHTML(mov.responsavel)}</strong>
          </div>

          <div class="recibo-campo full">
            <span>Observações</span>
            <strong>${escaparHTML(mov.obs || 'Sem observações adicionais.')}</strong>
          </div>
        </div>

        <div class="recibo-assinaturas">
          <div class="recibo-assinatura-box">
            <strong>Responsável Almoxarifado</strong>
            <small>${escaparHTML(mov.registradoPor || 'Conferência Interna')}</small>
          </div>
          <div class="recibo-assinatura-box">
            <strong>${escaparHTML(mov.responsavel)}</strong>
            <small>Solicitante / Conferente</small>
          </div>
        </div>
      </div>

      <div class="recibo-rodape">
        <span>Emitido em: ${escaparHTML(formatarDataHoraAtual())}</span>
        <span>Via de Controle Interno</span>
      </div>
    </div>
  `;

  modalComprovante.classList.remove('hidden');
};

function fecharModalComprovante() {
  modalComprovante.classList.add('hidden');
}

btnFecharComprovante.addEventListener('click', fecharModalComprovante);
btnImprimirComprovante.addEventListener('click', () => window.print());
modalComprovante.addEventListener('click', (e) => {
  if (e.target === modalComprovante) fecharModalComprovante();
});

// Excluir material
window.excluirMaterial = function(id) {
  if (!isAdmin()) {
    mostrarMensagem('Apenas usuários com perfil ADMIN podem excluir materiais.', true);
    return;
  }

  const material = materiais.find(m => m.id === id);
  if (!material) return;

  if (material.saldo > 0) {
    mostrarMensagem('Não é possível excluir um item com saldo em estoque.', true);
    return;
  }

  if (confirm(`Deseja realmente excluir o material "${material.codigo} - ${material.nome}"?`)) {
    materiais = materiais.filter(m => m.id !== id);
    salvarDados();
    atualizarInterface();
    mostrarMensagem('Material excluído.');
  }
};

// Filtros
buscaEstoque.addEventListener('input', renderizarEstoque);
filtroStatusEstoque.addEventListener('change', renderizarEstoque);
filtroCautela.addEventListener('change', renderizarCautelas);
filtroTipoMov.addEventListener('change', renderizarMovimentacoes);
buscaMov.addEventListener('input', renderizarMovimentacoes);

// Exportação Excel (.xlsx) em 3 abas
function ajustarLarguraColunas(ws, linhas) {
  const colWidths = linhas[0].map((_, colIndex) => {
    const maxLen = linhas.reduce((max, row) => {
      const val = row[colIndex] !== undefined && row[colIndex] !== null ? String(row[colIndex]) : '';
      return Math.max(max, val.length);
    }, 10);
    return { wch: Math.min(maxLen + 4, 48) };
  });
  ws['!cols'] = colWidths;
}

btnExcelCompleto.addEventListener('click', () => {
  if (typeof XLSX === 'undefined') {
    mostrarMensagem('Biblioteca Excel ainda carregando. Tente novamente.', true);
    return;
  }

  const wb = XLSX.utils.book_new();
  const dataEmissao = formatarDataHoraAtual();
  const dataArquivo = new Date().toISOString().slice(0, 10);

  const totalItens = materiais.length;
  const totalUnidades = materiais.reduce((acc, m) => acc + m.saldo, 0);
  const valorTotalEstoque = materiais.reduce((acc, m) => acc + (m.saldo * (m.custoMedio || 0)), 0);
  const itensCriticos = materiais.filter(m => m.saldo <= m.minimo && m.saldo > 0).length;
  const itensZerados = materiais.filter(m => m.saldo === 0).length;

  const dadosResumo = [
    ['RELATÓRIO GERENCIAL DE ALMOXARIFADO', ''],
    ['Data / Hora de Emissão', dataEmissao],
    ['Emitido por', usuarioLogado ? `${usuarioLogado.nome} (${usuarioLogado.matricula})` : 'Sistema'],
    ['', ''],
    ['INDICADOR', 'VALOR'],
    ['Total de Materiais Cadastrados', totalItens],
    ['Total de Unidades em Estoque', totalUnidades],
    ['Valor Total em Estoque (R$)', Number(valorTotalEstoque.toFixed(2))],
    ['Itens em Ponto de Reposição', itensCriticos],
    ['Itens Zerados', itensZerados],
    ['Cautelas em Aberto', cautelas.filter(c => c.status === 'EMPRESTADO').length],
    ['Total de Movimentações', movimentacoes.length]
  ];
  const wsResumo = XLSX.utils.aoa_to_sheet(dadosResumo);
  ajustarLarguraColunas(wsResumo, dadosResumo);
  XLSX.utils.book_append_sheet(wb, wsResumo, 'Resumo');

  const cabecalhoEstoque = [
    'Código',
    'Material',
    'Localização',
    'Lote',
    'Validade',
    'Retornável',
    'Unidade',
    'Mínimo',
    'Saldo Atual',
    'Custo Médio (R$)',
    'Valor Total (R$)',
    'Status'
  ];
  const linhasEstoque = materiais.map(mat => {
    const status = mat.saldo === 0 ? 'ZERADO' : (mat.saldo <= mat.minimo ? 'REPOR ESTOQUE' : 'NORMAL');
    return [
      mat.codigo,
      mat.nome,
      mat.local || '-',
      mat.lote || '-',
      mat.validade ? formatarDataValidade(mat.validade) : '-',
      mat.retornavel ? 'SIM' : 'NÃO',
      mat.unidade,
      mat.minimo,
      mat.saldo,
      Number((mat.custoMedio || 0).toFixed(2)),
      Number((mat.saldo * (mat.custoMedio || 0)).toFixed(2)),
      status
    ];
  });
  const tabelaDadosEstoque = [cabecalhoEstoque, ...linhasEstoque];
  const wsEstoque = XLSX.utils.aoa_to_sheet(tabelaDadosEstoque);
  ajustarLarguraColunas(wsEstoque, tabelaDadosEstoque);
  XLSX.utils.book_append_sheet(wb, wsEstoque, 'Posicao_Estoque');

  const cabecalhoMov = [
    'Protocolo',
    'Data / Hora',
    'Operação',
    'Código',
    'Material',
    'Quantidade',
    'Unidade',
    'Valor Unit. (R$)',
    'Lote',
    'Validade',
    'Origem / Destino',
    'Responsável',
    'Documento',
    'Registrado Por',
    'Situação',
    'Observação'
  ];
  const linhasMov = movimentacoes.map(mov => {
    const situacao = mov.estornada ? 'ESTORNADA' : (mov.ehEstorno ? 'ESTORNO' : 'ATIVA');
    return [
      `ALM-${mov.id.slice(-6)}`,
      mov.dataHora,
      mov.tipo,
      mov.codigo,
      mov.nomeMaterial,
      mov.quantidade,
      mov.unidade,
      Number((mov.valorUnitario || 0).toFixed(2)),
      mov.lote || '-',
      mov.validade ? formatarDataValidade(mov.validade) : '-',
      mov.origemDestino || '-',
      mov.responsavel,
      mov.documento,
      mov.registradoPor || '-',
      situacao,
      mov.obs || ''
    ];
  });
  const tabelaDadosMov = [cabecalhoMov, ...linhasMov];
  const wsMov = XLSX.utils.aoa_to_sheet(tabelaDadosMov);
  ajustarLarguraColunas(wsMov, tabelaDadosMov);
  XLSX.utils.book_append_sheet(wb, wsMov, 'Historico_Movimentacoes');

  XLSX.writeFile(wb, `controle-almoxarifado-${dataArquivo}.xlsx`);
  mostrarMensagem('Planilha Excel (.xlsx) exportada com 3 abas!');
});

// Backup e Restauração JSON
btnExportar.addEventListener('click', () => {
  const dados = {
    exportadoEm: new Date().toISOString(),
    materiais,
    movimentacoes,
    cautelas,
    funcionarios
  };
  const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `backup-almoxarifado-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  mostrarMensagem('Backup JSON exportado!');
});

inputImportar.addEventListener('change', (e) => {
  const arquivo = e.target.files[0];
  if (!arquivo) return;

  const reader = new FileReader();
  reader.onload = (evento) => {
    try {
      const dados = JSON.parse(evento.target.result);
      if (!Array.isArray(dados.materiais) || !Array.isArray(dados.movimentacoes)) {
        throw new Error('Formato inválido');
      }
      materiais = dados.materiais;
      movimentacoes = dados.movimentacoes;
      cautelas = Array.isArray(dados.cautelas) ? dados.cautelas : [];
      if (Array.isArray(dados.funcionarios) && dados.funcionarios.length > 0) {
        funcionarios = dados.funcionarios;
      }
      salvarDados();
      atualizarInterface();
      mostrarMensagem('Backup JSON restaurado com sucesso!');
    } catch (err) {
      mostrarMensagem('Arquivo de backup inválido.', true);
    }
    inputImportar.value = '';
  };
  reader.readAsText(arquivo);
});

sincronizarTelaAutenticacao();
