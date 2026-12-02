# Stylist

Guarda-roupa digital para organizar peças, criar looks e compartilhar combinações.

## Configuração

1. Copie `.env.example` para `.env.local` e preencha as credenciais do app Web Firebase.
2. No Firebase Authentication, habilite o provedor **E-mail/senha**.
3. Crie o Firestore e publique `firestore.rules`.
4. Execute `npm install` e `npm run dev`.

Sem as variáveis do Firebase, a aplicação informa que a configuração está indisponível e não usa dados de demonstração.

## Persistência e privacidade

- Perfil: `users/{uid}`.
- Peças e looks: `users/{uid}/clothes` e `users/{uid}/outfits`; looks mantêm snapshots das peças em `pieces` para inspeção e restauração após uma remoção do closet.
- Peças importadas da comunidade guardam `sourcePostId` e `sourceItemId`; looks copiados guardam `sourcePostId` para reconhecer importações já feitas.
- Feed e comentários para usuários autenticados: `community_posts` e sua subcoleção `comments`; denúncias de moderação ficam em `post_reports`.
- Denúncias usam o ID `${postId}_${uid}` para impedir duplicatas. Cada post mantém `reportsCount`; a partir de 3 denúncias distintas, fica oculto do feed e marcado `under_review`.
- Novas fotos do perfil e closet são otimizadas no navegador e salvas como Data URL nos respectivos documentos do Firestore, sem Firebase Storage. Arquivos de entrada podem ter até 10 MB; imagens finais são limitadas para respeitar o tamanho máximo dos documentos.
- Os Termos de Uso, a Política de Privacidade e as preferências de cookies ficam acessíveis no rodapé e no perfil. A exclusão da conta remove o perfil, peças, looks, publicações, comentários e denúncias antes de excluir o usuário no Firebase Authentication.

As regras Firestore restringem os dados de perfil, closet e looks ao proprietário. As publicações são acessíveis somente após autenticação.

## Comandos

- `npm run dev`: inicia o servidor local.
- `npm run lint`: executa ESLint.
- `npm run build`: gera a versão de produção.
