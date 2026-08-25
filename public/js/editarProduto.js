function alternarAlteracaoManual() {
    const checkbox = document.getElementById('checkbox-alterar-manual');
    const bloco = document.getElementById('bloco-alteracao-manual');

    bloco.style.display = checkbox.checked ? 'block' : 'none';
}