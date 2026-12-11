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
const buscaMov = document.getElementById('busca-mov');

// Referências do DOM - Modais
const modalEditar = document.getElementById('modal-editar');
const formEditarMaterial = document.getElementById('form-editar-material');
const btnCancelarEdicao = document.getElementById('btn-cancelar-edicao');
const modalComprovante = document.getElementById('modal-comprovante');
const conteudoComprovante = document.getElementById('conteudo-comprovante');
const btnFecharComprovante = document.getElementById('btn-fechar-comprovante');
const btnImprimirComprovante = document.getElementById('btn-imprimir-comprovante');

// Referências do DOM - Exportação e Backup
const btnCsvEstoque = document.getElementById('btn-csv-estoque');
const btnCsvMov = document.getElementById('btn-csv-mov');
const btnExportar = document.getElementById('btn-exportar');
const inputImportar = document.getElementById('input-importar');
const toast = document.getElementById('toast');

function isAdmin() {
  return usuarioLogado && usuarioLogado.cargo === 'ADMIN';
}

function salvarDados() {
  localStorage.setItem(STORAGE_MATERIAIS, JSON.stringify(materiais));
  localStorage.setItem(STORAGE_MOVIMENTACOES, JSON.stringify(movimentacoes));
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
  fecharModalComprovante();
  sincronizarTelaAutenticacao();
  mostrarMensagem('Sessão encerrada.');
});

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
      mov.responsavel.toLowerCase().includes(termo) ||
      mov.documento.toLowerCase().includes(termo);

    return bateTipo && bateTexto;
  });

  if (filtradas.length === 0) {
    tabelaMovimentacoes.innerHTML = '<tr><td colspan="11" class="empty-msg">Nenhuma movimentação encontrada.</td></tr>';
    return;
  }

  const podeEstornar = isAdmin();

  tabelaMovimentacoes.innerHTML = filtradas.map(mov => {
    const tipoBadge = mov.tipo === 'ENTRADA'
      ? '<span class="badge badge-entrada">ENTRADA (+)</span>'
      : '<span class="badge badge-saida">SAÍDA (-)</span>';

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
  renderizarMovimentacoes();
  renderizarFuncionarios();
}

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

function formatarDataHoraAtual() {
  const agora = new Date();
  return agora.toLocaleDateString('pt-BR') + ' ' + agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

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

  const novaMovimentacao = {
    id: Date.now().toString(),
    dataHora: formatarDataHoraAtual(),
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

// Estornar movimentação (somente ADMIN)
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

  // Se foi ENTRADA, estornar significa subtrair do saldo atual
  if (mov.tipo === 'ENTRADA' && material.saldo < mov.quantidade) {
    mostrarMensagem(`Não é possível estornar: o saldo atual (${material.saldo} ${material.unidade}) é menor que a entrada original.`, true);
    return;
  }

  if (!confirm(`Confirmar estorno da ${mov.tipo} de ${mov.quantidade} ${mov.unidade} de "${mov.nomeMaterial}" (Doc: ${mov.documento})?`)) {
    return;
  }

  const tipoInverso = mov.tipo === 'ENTRADA' ? 'SAIDA' : 'ENTRADA';
  if (tipoInverso === 'ENTRADA') {
    material.saldo += mov.quantidade;
  } else {
    material.saldo -= mov.quantidade;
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

// Comprovante / Recibo imprimível
window.abrirComprovante = function(movId) {
  const mov = movimentacoes.find(m => m.id === movId);
  if (!mov) return;

  const tituloTipo = mov.tipo === 'ENTRADA' ? 'COMPROVANTE DE ENTRADA DE MATERIAL' : 'COMPROVANTE DE RETIRADA / SAÍDA';
  const labelLocal = mov.tipo === 'ENTRADA' ? 'Fornecedor / Origem' : 'Destinatário / Setor';
  const labelPessoa = mov.tipo === 'ENTRADA' ? 'Conferente / Entregador' : 'Solicitante / Recebedor';

  conteudoComprovante.innerHTML = `
    <div style="border: 1px solid #cbd5e1; padding: 20px; border-radius: 8px; font-family: sans-serif; color: #0f172a;">
      <h2 style="margin: 0 0 4px 0; font-size: 18px; text-align: center;">${tituloTipo}</h2>
      <p style="margin: 0 0 16px 0; text-align: center; font-size: 12px; color: #475569;">Controle de Almoxarifado • Emitido em ${escaparHTML(mov.dataHora)}</p>
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-bottom: 14px;">
      <p style="margin: 6px 0;"><strong>Documento:</strong> ${escaparHTML(mov.documento)}</p>
      <p style="margin: 6px 0;"><strong>Material:</strong> ${escaparHTML(mov.codigo)} - ${escaparHTML(mov.nomeMaterial)}</p>
      <p style="margin: 6px 0;"><strong>Quantidade:</strong> ${mov.quantidade} ${escaparHTML(mov.unidade)}</p>
      <p style="margin: 6px 0;"><strong>${labelLocal}:</strong> ${escaparHTML(mov.origemDestino || '-')}</p>
      <p style="margin: 6px 0;"><strong>${labelPessoa}:</strong> ${escaparHTML(mov.responsavel)}</p>
      <p style="margin: 6px 0;"><strong>Registrado por:</strong> ${escaparHTML(mov.registradoPor || '-')}</p>
      <p style="margin: 6px 0;"><strong>Observação:</strong> ${escaparHTML(mov.obs || 'Nenhuma')}</p>
      <div style="display: flex; justify-content: space-between; gap: 24px; margin-top: 42px; text-align: center; font-size: 12px;">
        <div style="flex: 1; border-top: 1px solid #334155; padding-top: 6px;">Assinatura Almoxarifado</div>
        <div style="flex: 1; border-top: 1px solid #334155; padding-top: 6px;">Assinatura ${escaparHTML(mov.responsavel)}</div>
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
  if (e.target === modalComprovante) {
    fecharModalComprovante();
  }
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
buscaMov.addEventListener('input', renderizarMovimentacoes);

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

sincronizarTelaAutenticacao();
