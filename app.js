// Chaves de armazenamento no navegador
const STORAGE_MATERIAIS = 'almoxarifado_materiais_v1';
const STORAGE_MOVIMENTACOES = 'almoxarifado_movimentacoes_v1';
const STORAGE_FUNCIONARIOS = 'almoxarifado_funcionarios_v1';
const STORAGE_SESSAO = 'almoxarifado_sessao_v1';

// Funcionário fictício inicial para testes
const FUNCIONARIO_PADRAO = {
  matricula: 'MAT001',
  senha: '1234',
  nome: 'Administrador Simulado',
  cargo: 'ADMIN'
};

// Estado da aplicação
let materiais = JSON.parse(localStorage.getItem(STORAGE_MATERIAIS)) || [];
let movimentacoes = JSON.parse(localStorage.getItem(STORAGE_MOVIMENTACOES)) || [];
let funcionarios = JSON.parse(localStorage.getItem(STORAGE_FUNCIONARIOS));
let usuarioLogado = JSON.parse(localStorage.getItem(STORAGE_SESSAO)) || null;

// Garante que exista ao menos o funcionário fictício inicial
if (!Array.isArray(funcionarios) || funcionarios.length === 0) {
  funcionarios = [FUNCIONARIO_PADRAO];
  localStorage.setItem(STORAGE_FUNCIONARIOS, JSON.stringify(funcionarios));
}

// Referências do DOM - Login e Sessão
const loginScreen = document.getElementById('login-screen');
const appScreen = document.getElementById('app-screen');
const formLogin = document.getElementById('form-login');
const formNovoFuncLogin = document.getElementById('form-novo-funcionario-login');
const usuarioLogadoInfo = document.getElementById('usuario-logado-info');
const btnSair = document.getElementById('btn-sair');

// Referências do DOM - Admin Funcionários
const adminFuncSection = document.getElementById('admin-funcionarios-section');
const formNovoFuncAdmin = document.getElementById('form-novo-funcionario-admin');
const tabelaFuncionarios = document.getElementById('tabela-funcionarios');

// Referências do DOM - Sistema
const formMaterial = document.getElementById('form-material');
const formMovimentacao = document.getElementById('form-movimentacao');
const selectMaterial = document.getElementById('mov-material');
const selectTipoMov = document.getElementById('mov-tipo');
const labelOrigemDestino = document.getElementById('label-origem-destino');
const inputOrigemDestino = document.getElementById('mov-origem-destino');
const labelResponsavel = document.getElementById('label-responsavel');
const inputResponsavel = document.getElementById('mov-responsavel');
const tabelaEstoque = document.getElementById('tabela-estoque');
const tabelaMovimentacoes = document.getElementById('tabela-movimentacoes');
const buscaEstoque = document.getElementById('busca-estoque');
const filtroStatusEstoque = document.getElementById('filtro-status-estoque');
const filtroTipoMov = document.getElementById('filtro-tipo-mov');

// Referências do DOM - Modal de Edição
const modalEditar = document.getElementById('modal-editar');
const formEditarMaterial = document.getElementById('form-editar-material');
const btnCancelarEdicao = document.getElementById('btn-cancelar-edicao');

// Referências do DOM - Exportação e Backup
const btnCsvEstoque = document.getElementById('btn-csv-estoque');
const btnCsvMov = document.getElementById('btn-csv-mov');
const btnExportar = document.getElementById('btn-exportar');
const inputImportar = document.getElementById('input-importar');
const toast = document.getElementById('toast');

// Helper de permissão
function isAdmin() {
  return usuarioLogado && usuarioLogado.cargo === 'ADMIN';
}

// Salvar dados no localStorage
function salvarDados() {
  localStorage.setItem(STORAGE_MATERIAIS, JSON.stringify(materiais));
  localStorage.setItem(STORAGE_MOVIMENTACOES, JSON.stringify(movimentacoes));
  localStorage.setItem(STORAGE_FUNCIONARIOS, JSON.stringify(funcionarios));
}

// Exibir feedback visual (Toast)
function mostrarMensagem(texto, isError = false) {
  toast.textContent = texto;
  toast.className = isError ? 'toast show error' : 'toast show';
  setTimeout(() => {
    toast.className = 'toast';
  }, 3200);
}

// Escapar texto para evitar quebra de HTML
function escaparHTML(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

// Atualizar rótulos dinâmicos do formulário de movimentação (Entrada vs Saída)
function atualizarCamposMovimentacao() {
  if (selectTipoMov.value === 'ENTRADA') {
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

// Cadastrar novo funcionário fictício (reutilizável)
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

// Alternar entre tela de login e sistema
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

// Login por matrícula e senha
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

// Cadastro na tela de login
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

// Cadastro dentro do painel ADMIN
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

// Renderizar tabela de funcionários (ADMIN)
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

// Encerrar sessão
btnSair.addEventListener('click', () => {
  usuarioLogado = null;
  localStorage.removeItem(STORAGE_SESSAO);
  fecharModalEdicao();
  sincronizarTelaAutenticacao();
  mostrarMensagem('Sessão encerrada.');
});

// Atualizar indicadores (KPIs)
function atualizarKPIs() {
  const totalItens = materiais.length;
  const totalUnidades = materiais.reduce((acc, item) => acc + item.saldo, 0);
  const criticos = materiais.filter(item => item.saldo <= item.minimo).length;
  const totalMovs = movimentacoes.length;

  document.getElementById('kpi-total-itens').textContent = totalItens;
  document.getElementById('kpi-total-unidades').textContent = totalUnidades;
  document.getElementById('kpi-criticos').textContent = criticos;
  document.getElementById('kpi-movimentacoes').textContent = totalMovs;
}

// Atualizar o <select> de materiais no formulário de movimentação
function atualizarSelectMateriais() {
  const valorAtual = selectMaterial.value;
  selectMaterial.innerHTML = '<option value="">Selecione um material...</option>';

  const ordenados = [...materiais].sort((a, b) => a.nome.localeCompare(b.nome));
  ordenados.forEach(mat => {
    const option = document.createElement('option');
    option.value = mat.id;
    option.textContent = `${mat.codigo} - ${mat.nome} (Saldo: ${mat.saldo} ${mat.unidade})`;
    selectMaterial.appendChild(option);
  });

  if (valorAtual) {
    selectMaterial.value = valorAtual;
  }
}

// Renderizar tabela de estoque
function renderizarEstoque() {
  const termo = buscaEstoque.value.trim().toLowerCase();
  const statusFiltro = filtroStatusEstoque.value;

  const filtrados = materiais.filter(mat => {
    const bateBusca =
      mat.codigo.toLowerCase().includes(termo) ||
      mat.nome.toLowerCase().includes(termo) ||
      (mat.local && mat.local.toLowerCase().includes(termo));

    let bateStatus = true;
    if (statusFiltro === 'CRITICO') {
      bateStatus = mat.saldo <= mat.minimo;
    } else if (statusFiltro === 'ZERADO') {
      bateStatus = mat.saldo === 0;
    }

    return bateBusca && bateStatus;
  });

  if (filtrados.length === 0) {
    tabelaEstoque.innerHTML = '<tr><td colspan="8" class="empty-msg">Nenhum material encontrado para o filtro selecionado.</td></tr>';
    return;
  }

  const podeExcluir = isAdmin();

  tabelaEstoque.innerHTML = filtrados.map(mat => {
    let statusBadge = '<span class="badge badge-ok">Normal</span>';
    if (mat.saldo === 0) {
      statusBadge = '<span class="badge badge-zerado">Zerado</span>';
    } else if (mat.saldo <= mat.minimo) {
      statusBadge = '<span class="badge badge-baixo">Repor Estoque</span>';
    }

    const botaoExcluir = podeExcluir
      ? `<button type="button" class="btn btn-danger-sm" onclick="excluirMaterial('${mat.id}')">Excluir</button>`
      : `<span class="permissao-restrita">Exclusão: ADMIN</span>`;

    return `
      <tr>
        <td><strong>${escaparHTML(mat.codigo)}</strong></td>
        <td>${escaparHTML(mat.nome)}</td>
        <td>${escaparHTML(mat.local || '-')}</td>
        <td>${escaparHTML(mat.unidade)}</td>
        <td>${mat.minimo}</td>
        <td><strong>${mat.saldo}</strong></td>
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

// Renderizar histórico de movimentações
function renderizarMovimentacoes() {
  const filtro = filtroTipoMov.value;
  const filtradas = movimentacoes.filter(mov =>
    filtro === 'TODOS' ? true : mov.tipo === filtro
  );

  if (filtradas.length === 0) {
    tabelaMovimentacoes.innerHTML = '<tr><td colspan="10" class="empty-msg">Nenhuma movimentação encontrada.</td></tr>';
    return;
  }

  tabelaMovimentacoes.innerHTML = filtradas.map(mov => {
    const tipoBadge = mov.tipo === 'ENTRADA'
      ? '<span class="badge badge-entrada">ENTRADA (+)</span>'
      : '<span class="badge badge-saida">SAÍDA (-)</span>';

    return `
      <tr>
        <td>${escaparHTML(mov.dataHora)}</td>
        <td>${tipoBadge}</td>
        <td><strong>${escaparHTML(mov.codigo)}</strong></td>
        <td>${escaparHTML(mov.nomeMaterial)}</td>
        <td><strong>${mov.quantidade} ${escaparHTML(mov.unidade)}</strong></td>
        <td>${escaparHTML(mov.origemDestino || '-')}</td>
        <td>${escaparHTML(mov.responsavel)}</td>
        <td>${escaparHTML(mov.documento)}</td>
        <td>${escaparHTML(mov.registradoPor || '-')}</td>
        <td>${escaparHTML(mov.obs || '-')}</td>
      </tr>
    `;
  }).join('');
}

// Atualizar toda a tela
function atualizarInterface() {
  atualizarKPIs();
  atualizarSelectMateriais();
  renderizarEstoque();
  renderizarMovimentacoes();
  renderizarFuncionarios();
}

// Cadastrar novo material
formMaterial.addEventListener('submit', (e) => {
  e.preventDefault();

  const codigo = document.getElementById('mat-codigo').value.trim().toUpperCase();
  const unidade = document.getElementById('mat-unidade').value;
  const nome = document.getElementById('mat-nome').value.trim();
  const minimo = parseInt(document.getElementById('mat-minimo').value, 10);
  const local = document.getElementById('mat-local').value.trim();

  if (!codigo || !nome || isNaN(minimo) || minimo < 0) {
    mostrarMensagem('Preencha os campos obrigatórios corretamente.', true);
    return;
  }

  const codigoExiste = materiais.some(m => m.codigo === codigo);
  if (codigoExiste) {
    mostrarMensagem(`O código "${codigo}" já está cadastrado.`, true);
    return;
  }

  const novoMaterial = {
    id: Date.now().toString(),
    codigo,
    nome,
    unidade,
    minimo,
    local,
    saldo: 0
  };

  materiais.push(novoMaterial);
  salvarDados();
  atualizarInterface();
  formMaterial.reset();
  document.getElementById('mat-minimo').value = 5;
  mostrarMensagem(`Material ${codigo} cadastrado com sucesso!`);
});

// Abrir modal de edição de material
window.abrirModalEdicao = function(id) {
  const material = materiais.find(m => m.id === id);
  if (!material) return;

  document.getElementById('edit-id').value = material.id;
  document.getElementById('edit-codigo').value = material.codigo;
  document.getElementById('edit-unidade').value = material.unidade;
  document.getElementById('edit-nome').value = material.nome;
  document.getElementById('edit-minimo').value = material.minimo;
  document.getElementById('edit-local').value = material.local || '';

  modalEditar.classList.remove('hidden');
};

function fecharModalEdicao() {
  modalEditar.classList.add('hidden');
  formEditarMaterial.reset();
}

btnCancelarEdicao.addEventListener('click', fecharModalEdicao);

modalEditar.addEventListener('click', (e) => {
  if (e.target === modalEditar) {
    fecharModalEdicao();
  }
});

// Salvar edição do material
formEditarMaterial.addEventListener('submit', (e) => {
  e.preventDefault();

  const id = document.getElementById('edit-id').value;
  const nome = document.getElementById('edit-nome').value.trim();
  const unidade = document.getElementById('edit-unidade').value;
  const minimo = parseInt(document.getElementById('edit-minimo').value, 10);
  const local = document.getElementById('edit-local').value.trim();

  if (!nome || isNaN(minimo) || minimo < 0) {
    mostrarMensagem('Informe uma descrição válida e estoque mínimo maior ou igual a 0.', true);
    return;
  }

  const material = materiais.find(m => m.id === id);
  if (!material) {
    mostrarMensagem('Material não encontrado.', true);
    return;
  }

  material.nome = nome;
  material.unidade = unidade;
  material.minimo = minimo;
  material.local = local;

  salvarDados();
  atualizarInterface();
  fecharModalEdicao();
  mostrarMensagem(`Material ${material.codigo} atualizado!`);
});

// Registrar entrada ou saída
formMovimentacao.addEventListener('submit', (e) => {
  e.preventDefault();

  if (!usuarioLogado) {
    mostrarMensagem('Faça login antes de movimentar o estoque.', true);
    return;
  }

  const materialId = selectMaterial.value;
  const tipo = selectTipoMov.value;
  const quantidade = parseInt(document.getElementById('mov-quantidade').value, 10);
  const origemDestino = inputOrigemDestino.value.trim();
  const responsavel = inputResponsavel.value.trim();
  const documento = document.getElementById('mov-documento').value.trim();
  const obs = document.getElementById('mov-obs').value.trim();

  if (!materialId || isNaN(quantidade) || quantidade <= 0 || !origemDestino || !responsavel || !documento) {
    mostrarMensagem('Preencha todos os campos obrigatórios da movimentação.', true);
    return;
  }

  const material = materiais.find(m => m.id === materialId);
  if (!material) {
    mostrarMensagem('Material não encontrado.', true);
    return;
  }

  if (tipo === 'SAIDA' && quantidade > material.saldo) {
    mostrarMensagem(`Saldo insuficiente! Disponível: ${material.saldo} ${material.unidade}.`, true);
    return;
  }

  if (tipo === 'ENTRADA') {
    material.saldo += quantidade;
  } else {
    material.saldo -= quantidade;
  }

  const agora = new Date();
  const dataHora = agora.toLocaleDateString('pt-BR') + ' ' + agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const novaMovimentacao = {
    id: Date.now().toString(),
    dataHora,
    tipo,
    materialId: material.id,
    codigo: material.codigo,
    nomeMaterial: material.nome,
    unidade: material.unidade,
    quantidade,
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

// Excluir material (somente ADMIN e com saldo igual a 0)
window.excluirMaterial = function(id) {
  if (!isAdmin()) {
    mostrarMensagem('Apenas usuários com perfil ADMIN podem excluir materiais.', true);
    return;
  }

  const material = materiais.find(m => m.id === id);
  if (!material) return;

  if (material.saldo > 0) {
    mostrarMensagem('Não é possível excluir um item com saldo em estoque. Dê saída antes.', true);
    return;
  }

  if (confirm(`Deseja realmente excluir o material "${material.codigo} - ${material.nome}"?`)) {
    materiais = materiais.filter(m => m.id !== id);
    salvarDados();
    atualizarInterface();
    mostrarMensagem('Material excluído.');
  }
};

// Filtros em tempo real
buscaEstoque.addEventListener('input', renderizarEstoque);
filtroStatusEstoque.addEventListener('change', renderizarEstoque);
filtroTipoMov.addEventListener('change', renderizarMovimentacoes);

// Helper para gerar arquivo CSV compatível com Excel PT-BR
function baixarCSV(nomeArquivo, linhas) {
  const csvContent = linhas
    .map(colunas => colunas.map(valor => `"${String(valor ?? '').replace(/"/g, '""')}"`).join(';'))
    .join('\r\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  a.click();
  URL.revokeObjectURL(url);
}

btnCsvEstoque.addEventListener('click', () => {
  const dataHoje = new Date().toISOString().slice(0, 10);
  const linhas = [
    ['Codigo', 'Material', 'Localizacao', 'Unidade', 'Estoque Minimo', 'Saldo Atual', 'Status']
  ];

  materiais.forEach(mat => {
    const status = mat.saldo === 0 ? 'Zerado' : (mat.saldo <= mat.minimo ? 'Repor Estoque' : 'Normal');
    linhas.push([mat.codigo, mat.nome, mat.local || '', mat.unidade, mat.minimo, mat.saldo, status]);
  });

  baixarCSV(`estoque-almoxarifado-${dataHoje}.csv`, linhas);
  mostrarMensagem('CSV de estoque exportado!');
});

btnCsvMov.addEventListener('click', () => {
  const dataHoje = new Date().toISOString().slice(0, 10);
  const linhas = [
    ['Data Hora', 'Tipo', 'Codigo', 'Material', 'Quantidade', 'Unidade', 'Origem ou Destino', 'Responsavel', 'Documento', 'Registrado Por', 'Observacao']
  ];

  movimentacoes.forEach(mov => {
    linhas.push([
      mov.dataHora,
      mov.tipo,
      mov.codigo,
      mov.nomeMaterial,
      mov.quantidade,
      mov.unidade,
      mov.origemDestino || '',
      mov.responsavel,
      mov.documento,
      mov.registradoPor || '',
      mov.obs || ''
    ]);
  });

  baixarCSV(`movimentacoes-almoxarifado-${dataHoje}.csv`, linhas);
  mostrarMensagem('CSV de movimentações exportado!');
});

// Exportar Backup JSON
btnExportar.addEventListener('click', () => {
  const dados = {
    exportadoEm: new Date().toISOString(),
    materiais,
    movimentacoes,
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

// Importar Backup JSON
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

// Inicializar tela de acordo com a sessão
sincronizarTelaAutenticacao();
