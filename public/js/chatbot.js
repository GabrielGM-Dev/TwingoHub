const abrirModal = document.getElementById('chatbot-abrir')
const fecharModal = document.getElementById('chatbot-fechar')
const modalChatbot = document.getElementById('modal-chatbot')

abrirModal.addEventListener('click', ()=> {
    modalChatbot.classList.add('aberto')
})

fecharModal.addEventListener('click', ()=> {
    modalChatbot.classList.remove('aberto')
})